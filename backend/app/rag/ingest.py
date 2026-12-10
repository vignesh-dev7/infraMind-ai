"""
Ingest knowledge Markdown files into Qdrant.

  python -m app.rag.ingest             only new or changed files are embedded
  python -m app.rag.ingest --dry-run   parse and chunk only (no API calls, no Qdrant)
  python -m app.rag.ingest --rebuild   delete the collection and ingest everything

Use --rebuild after changing EMBEDDING_* or RAG_CHUNK_* settings.
"""

import argparse
import sys
import uuid

from qdrant_client import models

from app.rag.config import RAGConfig
from app.rag.documents import chunk_document, load_documents
from app.rag.embeddings import get_embedding_info, get_embeddings
from app.rag.vector_store import (
    EmbeddingMismatchError,
    ensure_collection,
    get_qdrant_client,
    source_filter,
)

# Fixed namespace for stable point IDs. Never change it:
# existing points would no longer match and would be duplicated.
POINT_ID_NAMESPACE = uuid.UUID("6f1c2a4e-0d3b-4c55-9a7e-2b1f0c9d8e71")


def point_id(source: str, chunk_index: int) -> str:
    return str(uuid.uuid5(POINT_ID_NAMESPACE, f"{source}#{chunk_index}"))


def stored_hashes(client, collection: str) -> dict[str, set[str]]:
    """Map each stored source file to the content hashes of its chunks."""
    result: dict[str, set[str]] = {}
    offset = None

    while True:
        points, offset = client.scroll(
            collection_name=collection,
            limit=256,
            offset=offset,
            with_payload=["source", "content_hash"],
            with_vectors=False,
        )
        for point in points:
            payload = point.payload or {}
            if payload.get("source"):
                result.setdefault(payload["source"], set()).add(payload.get("content_hash"))
        if offset is None:
            return result


def print_dry_run(chunks_by_source: dict) -> None:
    for source, chunks in chunks_by_source.items():
        print(f"\n{source}: {len(chunks)} chunks")
        for chunk in chunks:
            print(f"  [{chunk.chunk_index}] {chunk.section} ({len(chunk.text)} chars)")


def ingest(dry_run: bool = False, rebuild: bool = False) -> None:
    documents = load_documents(RAGConfig.KNOWLEDGE_DIR)
    if RAGConfig.UPLOAD_DIR.is_dir():
        # Shipped documents win over an upload with the same path.
        shipped = {doc.source for doc in documents}
        documents += [
            doc for doc in load_documents(RAGConfig.UPLOAD_DIR) if doc.source not in shipped
        ]
    chunks_by_source = {
        doc.source: chunk_document(doc, RAGConfig.CHUNK_SIZE, RAGConfig.CHUNK_OVERLAP)
        for doc in documents
    }
    total_chunks = sum(len(chunks) for chunks in chunks_by_source.values())
    print(f"Found {len(documents)} files, {total_chunks} chunks in {RAGConfig.KNOWLEDGE_DIR}")

    if dry_run:
        print_dry_run(chunks_by_source)
        return

    client = get_qdrant_client()
    collection = RAGConfig.QDRANT_COLLECTION

    if rebuild and client.collection_exists(collection):
        client.delete_collection(collection)
        print(f"Deleted collection '{collection}'")

    if ensure_collection(client, collection):
        print(f"Created collection '{collection}' ({get_embedding_info()})")

    existing = stored_hashes(client, collection)
    embeddings = get_embeddings()
    info = get_embedding_info()
    stats = {"unchanged": 0, "updated": 0, "removed": 0, "chunks": 0}

    for document in documents:
        source = document.source
        chunks = chunks_by_source[source]

        if existing.get(source) == {document.content_hash}:
            stats["unchanged"] += 1
            continue

        # Embed first: if the API fails, the old chunks stay in place.
        vectors = embeddings.embed_documents([c.text for c in chunks]) if chunks else []

        points = [
            models.PointStruct(
                id=point_id(source, chunk.chunk_index),
                vector=vector,
                payload={
                    "text": chunk.text,
                    "source": source,
                    "section": chunk.section,
                    "chunk_index": chunk.chunk_index,
                    **chunk.metadata,
                    "content_hash": chunk.content_hash,
                    "embedding_provider": info["provider"],
                    "embedding_model": info["model"],
                },
            )
            for chunk, vector in zip(chunks, vectors)
        ]

        # Remove old chunks first: the new version may have fewer.
        client.delete(
            collection_name=collection,
            points_selector=models.FilterSelector(filter=source_filter(source)),
        )
        if points:
            client.upsert(collection_name=collection, points=points)

        stats["updated"] += 1
        stats["chunks"] += len(points)
        print(f"  updated   {source} ({len(points)} chunks)")

    for source in sorted(set(existing) - set(chunks_by_source)):
        client.delete(
            collection_name=collection,
            points_selector=models.FilterSelector(filter=source_filter(source)),
        )
        stats["removed"] += 1
        print(f"  removed   {source}")

    total = client.count(collection_name=collection, exact=True).count
    print(
        f"\nDone: {stats['updated']} updated ({stats['chunks']} chunks embedded), "
        f"{stats['unchanged']} unchanged, {stats['removed']} removed. "
        f"Collection '{collection}' now has {total} points."
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingest knowledge files into Qdrant.")
    parser.add_argument("--dry-run", action="store_true", help="parse and chunk only")
    parser.add_argument("--rebuild", action="store_true", help="delete and rebuild the collection")
    args = parser.parse_args()

    try:
        ingest(dry_run=args.dry_run, rebuild=args.rebuild)
    except (ValueError, EmbeddingMismatchError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())