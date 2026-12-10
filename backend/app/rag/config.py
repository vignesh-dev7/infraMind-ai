"""
RAG configuration.

Embedding settings are independent of LLM_PROVIDER: the chat model can
change without touching stored vectors. Changing the embedding provider,
model or dimensions requires re-running ingestion.
"""

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class RAGConfig:
    """Central configuration for embeddings, Qdrant and retrieval."""

    # Embeddings
    EMBEDDING_PROVIDER = os.getenv("EMBEDDING_PROVIDER", "gemini").lower()
    EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "gemini-embedding-001")
    EMBEDDING_DIMENSIONS = int(os.getenv("EMBEDDING_DIMENSIONS", "768"))

    # Qdrant
    QDRANT_URL = os.getenv("QDRANT_URL", "http://localhost:6333")
    QDRANT_API_KEY = os.getenv("QDRANT_API_KEY") or None
    QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "inframind_knowledge")
    QDRANT_TIMEOUT_SECONDS = int(os.getenv("QDRANT_TIMEOUT_SECONDS", "10"))

    # Documents and chunking (used from Step 4)
    KNOWLEDGE_DIR = Path(os.getenv("KNOWLEDGE_DIR") or PROJECT_ROOT / "knowledge")
    CHUNK_SIZE = int(os.getenv("RAG_CHUNK_SIZE", "1000"))
    CHUNK_OVERLAP = int(os.getenv("RAG_CHUNK_OVERLAP", "150"))

    # Uploaded documents, kept apart from the shipped ones.
    UPLOAD_DIR = Path(os.getenv("KNOWLEDGE_UPLOAD_DIR") or PROJECT_ROOT / "knowledge-uploads")
    UPLOAD_ENABLED = os.getenv("KNOWLEDGE_UPLOAD_ENABLED", "false").lower() == "true"

    # Retrieval (used from Step 5)
    TOP_K = int(os.getenv("RAG_TOP_K", "4"))
    MIN_SCORE = float(os.getenv("RAG_MIN_SCORE", "0.60"))