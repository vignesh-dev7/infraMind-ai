"""
Qdrant access shared by ingestion (Step 4) and retrieval (Step 5).
"""

from functools import lru_cache

from qdrant_client import QdrantClient, models

from app.rag.config import RAGConfig
from app.rag.embeddings import get_embedding_info

# Payload fields indexed for fast filtering in Step 5.
KEYWORD_INDEXES = ("source", "doc_type", "category", "tags")


class EmbeddingMismatchError(Exception):
    """Stored vectors were made by a different embedding model or size."""


@lru_cache(maxsize=1)
def get_qdrant_client() -> QdrantClient:
    return QdrantClient(
        url=RAGConfig.QDRANT_URL,
        api_key=RAGConfig.QDRANT_API_KEY,
        timeout=RAGConfig.QDRANT_TIMEOUT_SECONDS,
    )


def source_filter(source: str) -> models.Filter:
    """Match all chunks that came from one knowledge file."""
    return models.Filter(
        must=[
            models.FieldCondition(
                key="source",
                match=models.MatchValue(value=source),
            )
        ]
    )


def check_embedding_compatibility(client: QdrantClient, collection: str) -> None:
    info = get_embedding_info()

    size = client.get_collection(collection).config.params.vectors.size
    if size != info["dimensions"]:
        raise EmbeddingMismatchError(
            f"Collection '{collection}' stores {size}-dimension vectors, but "
            f"EMBEDDING_DIMENSIONS is {info['dimensions']}. "
            "Run: python -m app.rag.ingest --rebuild"
        )

    points, _ = client.scroll(
        collection_name=collection,
        limit=1,
        with_payload=["embedding_provider", "embedding_model"],
        with_vectors=False,
    )
    if points:
        payload = points[0].payload or {}
        stored = (payload.get("embedding_provider"), payload.get("embedding_model"))
        expected = (info["provider"], info["model"])
        if stored != expected:
            raise EmbeddingMismatchError(
                f"Collection '{collection}' was built with {stored}, "
                f"but the configured embedding model is {expected}. "
                "Run: python -m app.rag.ingest --rebuild"
            )


def ensure_collection(client: QdrantClient, collection: str) -> bool:
    """Create the collection if missing. Returns True if it was created."""
    if client.collection_exists(collection):
        check_embedding_compatibility(client, collection)
        return False

    client.create_collection(
        collection_name=collection,
        vectors_config=models.VectorParams(
            size=get_embedding_info()["dimensions"],
            distance=models.Distance.COSINE,
        ),
    )

    for field_name in KEYWORD_INDEXES:
        client.create_payload_index(
            collection_name=collection,
            field_name=field_name,
            field_schema=models.PayloadSchemaType.KEYWORD,
        )

    return True