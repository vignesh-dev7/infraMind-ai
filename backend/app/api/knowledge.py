"""
Runbook upload.

Off unless KNOWLEDGE_UPLOAD_ENABLED=true: InfraMind has no login, and an
uploaded document becomes part of what the assistant tells everyone.
Uploads are stored apart from the documents shipped with the code, so they
survive an image rebuild. They can add files but not replace shipped ones.
"""

import logging
import re
import tempfile
import threading
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.rag.config import RAGConfig
from app.rag.documents import load_document, load_documents
from app.rag.ingest import ingest

logger = logging.getLogger(__name__)
router = APIRouter()

FOLDERS = {"runbook": "runbooks", "environment": "environment", "architecture": "architecture"}
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}\.md$")

# Ingestion rewrites the collection; one at a time.
_lock = threading.Lock()


class Upload(BaseModel):
    filename: str = Field(description="Lower-case letters, digits and dashes, ending in .md")
    doc_type: Literal["runbook", "environment", "architecture"]
    content: str = Field(min_length=1, max_length=100_000)


def _titles(root: Path, uploaded: bool) -> list[dict]:
    if not root.is_dir():
        return []
    return [
        {"source": d.source, "title": d.metadata["title"], "uploaded": uploaded}
        for d in load_documents(root)
    ]


@router.get("/knowledge/documents")
def list_documents():
    return {
        "upload_enabled": RAGConfig.UPLOAD_ENABLED,
        "documents": _titles(RAGConfig.KNOWLEDGE_DIR, False)
        + _titles(RAGConfig.UPLOAD_DIR, True),
    }


@router.post("/knowledge/documents", status_code=201)
def upload_document(upload: Upload):
    if not RAGConfig.UPLOAD_ENABLED:
        raise HTTPException(403, "Upload is disabled. Set KNOWLEDGE_UPLOAD_ENABLED=true.")
    if not NAME_RE.match(upload.filename):
        raise HTTPException(
            422, "File name: lower-case letters, digits and dashes, ending in .md"
        )

    source = f"{FOLDERS[upload.doc_type]}/{upload.filename}"
    if (RAGConfig.KNOWLEDGE_DIR / source).exists():
        raise HTTPException(409, f"{source} is shipped with InfraMind. Use another name.")

    # Check the front matter before keeping the file.
    with tempfile.TemporaryDirectory() as tmp:
        draft = Path(tmp) / upload.filename
        draft.write_text(upload.content, encoding="utf-8")
        try:
            document = load_document(draft, Path(tmp))
        except Exception as exc:
            raise HTTPException(422, f"Invalid document: {str(exc).split(': ', 1)[-1]}")
    if document.metadata["doc_type"] != upload.doc_type:
        raise HTTPException(422, "doc_type in the front matter does not match the selected type")

    target = RAGConfig.UPLOAD_DIR / source
    with _lock:
        previous = target.read_text(encoding="utf-8") if target.exists() else None
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(upload.content, encoding="utf-8")
        try:
            ingest()
        except Exception:
            logger.exception("Ingestion failed after upload of %s", source)
            if previous is None:
                target.unlink()
            else:
                target.write_text(previous, encoding="utf-8")
            raise HTTPException(503, "The document could not be indexed. It was not saved.")

    return {"source": source, "title": document.metadata["title"]}


@router.delete("/knowledge/documents/{folder}/{filename}", status_code=204)
def delete_document(folder: str, filename: str):
    """Delete an uploaded document. Shipped documents cannot be deleted."""
    if not RAGConfig.UPLOAD_ENABLED:
        raise HTTPException(403, "Upload is disabled. Set KNOWLEDGE_UPLOAD_ENABLED=true.")
    if folder not in FOLDERS.values() or not NAME_RE.match(filename):
        raise HTTPException(404, "No such uploaded document")

    source = f"{folder}/{filename}"
    target = RAGConfig.UPLOAD_DIR / source
    with _lock:
        if not target.is_file():
            raise HTTPException(404, "No such uploaded document")
        content = target.read_text(encoding="utf-8")
        target.unlink()
        try:
            ingest()  # removes the chunks of files that are gone
        except Exception:
            logger.exception("Ingestion failed after deleting %s", source)
            target.write_text(content, encoding="utf-8")
            raise HTTPException(503, "The document could not be removed from the index.")
