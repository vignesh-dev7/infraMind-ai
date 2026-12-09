"""
Knowledge base tool for the agent (Phase 5).

Searches the runbooks, environment notes and InfraMind documentation
stored in Qdrant. Known failures are returned as structured errors with
the same shape as the Kubernetes tools, so the agent can still answer
from live cluster data when the knowledge base is unavailable.
"""

import logging

from langchain_core.tools import tool

from app.rag.config import RAGConfig
from app.rag.retriever import KnowledgeBaseError, search_knowledge
from app.rag.vector_store import EmbeddingMismatchError

logger = logging.getLogger(__name__)

DOC_TYPES = ("runbook", "environment", "architecture")


def _error(category: str, message: str, retryable: bool = False) -> dict:
    return {
        "error": True,
        "category": category,
        "message": message,
        "retryable": retryable,
    }


@tool
def knowledge_search_tool(query: str, doc_type: str = None) -> dict:
    """Search the InfraMind knowledge base: troubleshooting runbooks, notes
    about this cluster's environment, and InfraMind's own documentation.

    Use it to explain why a Kubernetes problem happens and how to fix it
    (for example CrashLoopBackOff, OOMKilled, ImagePullBackOff, Pending pods,
    NotReady nodes, evictions, probe failures, RBAC forbidden errors, missing
    metrics), or for questions about this environment or InfraMind itself.
    It does not return live cluster state; use the Kubernetes tools for that.

    Args:
        query: Short description of the problem or question,
            for example "container killed with exit code 137".
        doc_type: Optional filter: "runbook" (troubleshooting steps),
            "environment" (this cluster's setup) or "architecture" (InfraMind).
    """
    if doc_type is not None and doc_type not in DOC_TYPES:
        return _error(
            "invalid_input",
            f"doc_type must be one of {', '.join(DOC_TYPES)}, or omitted.",
        )

    try:
        results = search_knowledge(
            query,
            top_k=RAGConfig.TOP_K,
            doc_type=doc_type,
            min_score=RAGConfig.MIN_SCORE,
        )
    except ValueError as exc:
        return _error("invalid_input", str(exc))
    except EmbeddingMismatchError as exc:
        logger.warning("Knowledge base embedding mismatch: %s", exc)
        return _error(
            "knowledge_misconfigured",
            "The knowledge base was built with a different embedding model "
            "and must be re-ingested by an administrator.",
        )
    except KnowledgeBaseError as exc:
        logger.warning("Knowledge base unavailable: %s", exc)
        return _error(
            "knowledge_unavailable",
            "The knowledge base is not available right now.",
        )

    if not results:
        return {
            "query": query,
            "found": 0,
            "message": "No relevant documentation found in the knowledge base.",
        }

    return {
        "query": query,
        "found": len(results),
        "results": results,
    }


KNOWLEDGE_TOOLS = [knowledge_search_tool]