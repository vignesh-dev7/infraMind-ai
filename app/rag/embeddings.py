"""
Embedding model factory.

Returns a LangChain `Embeddings` object (embed_documents / embed_query),
so ingestion and retrieval code does not depend on the provider.
"""

from functools import lru_cache

from langchain_core.embeddings import Embeddings

from app.llm.config import LLMConfig
from app.rag.config import RAGConfig


@lru_cache(maxsize=1)
def get_embeddings() -> Embeddings:
    """Create the configured embedding model (cached, one per process)."""

    provider = RAGConfig.EMBEDDING_PROVIDER

    if provider == "gemini":
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        api_key = LLMConfig.API_KEYS.get("gemini")

        if not api_key:
            raise ValueError(
                "GEMINI_API_KEY is missing (required for Gemini embeddings)."
            )

        # embed_documents() uses task type RETRIEVAL_DOCUMENT and
        # embed_query() uses RETRIEVAL_QUERY automatically.
        return GoogleGenerativeAIEmbeddings(
            model=RAGConfig.EMBEDDING_MODEL,
            google_api_key=api_key,
            output_dimensionality=RAGConfig.EMBEDDING_DIMENSIONS,
        )

    if provider in ("openai", "local"):
        raise NotImplementedError(
            f"Embedding provider '{provider}' is not implemented yet."
        )

    raise ValueError(f"Unsupported embedding provider: {provider}")


def get_embedding_info() -> dict:
    """
    Identify the embedding model in use.

    Stored with the Qdrant collection (Step 4) so vectors from one model
    are never searched with another.
    """
    return {
        "provider": RAGConfig.EMBEDDING_PROVIDER,
        "model": RAGConfig.EMBEDDING_MODEL,
        "dimensions": RAGConfig.EMBEDDING_DIMENSIONS,
    }