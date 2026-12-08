"""
Knowledge retrieval (Phase 4, Step 5).

search_knowledge() embeds a question, searches the Qdrant collection built
by app.rag.ingest and returns plain dicts the agent can cite (Phase 5).
"""

from qdrant_client import models
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from app.rag.config import RAGConfig
from app.rag.embeddings import get_embeddings
from app.rag.vector_store import check_embedding_compatibility, get_qdrant_client

# Payload fields returned with each result (all written by ingest.py).
RESULT_FIELDS = (
    "text",
    "source",
    "section",
    "title",
    "doc_type",
    "category",
    "tags",
    "last_verified",
)

# Errors raised by qdrant-client when the server is down, times out
# or answers with an error status.
QDRANT_ERRORS = (ResponseHandlingException, UnexpectedResponse)


class KnowledgeBaseError(Exception):
    """Base class for knowledge retrieval failures."""


class KnowledgeBaseUnavailableError(KnowledgeBaseError):
    """Qdrant cannot be reached or the knowledge collection does not exist."""


# Collections already checked in this process (existence + embedding model).
_checked_collections: set[str] = set()


def _ensure_ready(client, collection: str) -> None:
    """Fail fast before spending an embedding API call."""
    if collection in _checked_collections:
        return

    if not client.collection_exists(collection):
        raise KnowledgeBaseUnavailableError(
            f"Knowledge collection '{collection}' does not exist. "
            "Run: python -m app.rag.ingest"
        )

    # Raises EmbeddingMismatchError if the vectors came from another model.
    check_embedding_compatibility(client, collection)
    _checked_collections.add(collection)


def build_filter(
    doc_type: str | None = None,
    category: str | None = None,
    tags: str | list[str] | None = None,
) -> models.Filter | None:
    """Build a Qdrant filter from the optional arguments (None = no filter)."""
    conditions = []

    if doc_type:
        conditions.append(
            models.FieldCondition(key="doc_type", match=models.MatchValue(value=doc_type))
        )
    if category:
        conditions.append(
            models.FieldCondition(key="category", match=models.MatchValue(value=category))
        )
    if tags:
        if isinstance(tags, str):
            tags = [tags]
        # MatchAny: the chunk has at least one of the given tags.
        conditions.append(
            models.FieldCondition(key="tags", match=models.MatchAny(any=list(tags)))
        )

    return models.Filter(must=conditions) if conditions else None


def _to_result(point) -> dict:
    payload = point.payload or {}
    result = {field: payload.get(field) for field in RESULT_FIELDS}
    result["score"] = round(point.score, 4)
    return result


def search_knowledge(
    query: str,
    top_k: int | None = None,
    doc_type: str | None = None,
    category: str | None = None,
    tags: str | list[str] | None = None,
    min_score: float | None = None,
) -> list[dict]:
    """
    Return the knowledge chunks most relevant to `query`, best first.

    Each result: text, source, section, title, doc_type, category, tags,
    last_verified, score (cosine similarity, higher is closer).
    """
    query = (query or "").strip()
    if not query:
        raise ValueError("query must not be empty")

    top_k = top_k or RAGConfig.TOP_K
    if top_k < 1:
        raise ValueError("top_k must be at least 1")

    client = get_qdrant_client()
    collection = RAGConfig.QDRANT_COLLECTION

    try:
        _ensure_ready(client, collection)
    except QDRANT_ERRORS as exc:
        raise KnowledgeBaseUnavailableError(
            f"Qdrant is not reachable at {RAGConfig.QDRANT_URL}: {exc}"
        ) from exc

    # Task type RETRIEVAL_QUERY (documents were embedded as RETRIEVAL_DOCUMENT).
    vector = get_embeddings().embed_query(query)

    try:
        response = client.query_points(
            collection_name=collection,
            query=vector,
            query_filter=build_filter(doc_type, category, tags),
            limit=top_k,
            score_threshold=min_score,
            with_payload=True,
            with_vectors=False,
        )
    except QDRANT_ERRORS as exc:
        raise KnowledgeBaseUnavailableError(f"Knowledge search failed: {exc}") from exc

    return [_to_result(point) for point in response.points]