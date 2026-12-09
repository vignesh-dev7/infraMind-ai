"""
Load knowledge Markdown files and split them into chunks.

No network calls here, so chunking can be checked without Qdrant or an
embedding API:  python -m app.rag.ingest --dry-run
"""

import hashlib
import re
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

import yaml

FRONT_MATTER_RE = re.compile(r"\A---\n(.*?)\n---\n(.*)\Z", re.S)

REQUIRED_KEYS = (
    "title",
    "doc_type",
    "category",
    "tags",
    "resources",
    "last_verified",
)


@dataclass
class KnowledgeDocument:
    source: str          # path relative to the knowledge dir, e.g. runbooks/oomkilled.md
    metadata: dict       # front matter (REQUIRED_KEYS only)
    body: str            # Markdown after the front matter
    content_hash: str    # sha256 of the whole file, used to skip unchanged files


@dataclass
class Chunk:
    source: str
    chunk_index: int
    section: str
    text: str
    metadata: dict
    content_hash: str


def _normalize(value):
    """Make YAML values JSON-friendly for the Qdrant payload."""
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, list):
        return [str(item) for item in value]
    return str(value) if value is not None else None


def load_document(path: Path, root: Path) -> KnowledgeDocument:
    raw = path.read_text(encoding="utf-8").replace("\r\n", "\n")

    match = FRONT_MATTER_RE.match(raw)
    if not match:
        raise ValueError(f"{path}: missing YAML front matter")

    front_matter = yaml.safe_load(match.group(1)) or {}
    missing = [key for key in REQUIRED_KEYS if key not in front_matter]
    if missing:
        raise ValueError(f"{path}: front matter is missing {missing}")

    return KnowledgeDocument(
        source=path.relative_to(root).as_posix(),
        metadata={key: _normalize(front_matter[key]) for key in REQUIRED_KEYS},
        body=match.group(2),
        content_hash=hashlib.sha256(raw.encode("utf-8")).hexdigest(),
    )


def load_documents(root: Path) -> list[KnowledgeDocument]:
    if not root.is_dir():
        raise ValueError(f"Knowledge directory not found: {root}")
    return [load_document(path, root) for path in sorted(root.rglob("*.md"))]


def _add_section(sections: list, heading: str, lines: list[str]) -> None:
    text = "\n".join(lines).strip()
    if text:
        sections.append((heading, text))


def split_sections(body: str) -> list[tuple[str, str]]:
    """
    Split Markdown into (heading, text) at '## ' headings.

    Lines inside ``` code blocks are never treated as headings
    (a bash comment like '## step' must not start a new section).
    The '# Title' line is skipped: the title is already in metadata.
    """
    sections: list[tuple[str, str]] = []
    heading = "Introduction"
    lines: list[str] = []
    in_code_block = False

    for line in body.splitlines():
        if line.lstrip().startswith("```"):
            in_code_block = not in_code_block

        if not in_code_block and line.startswith("## "):
            _add_section(sections, heading, lines)
            heading, lines = line[3:].strip(), []
        elif not in_code_block and line.startswith("# "):
            continue
        else:
            lines.append(line)

    _add_section(sections, heading, lines)
    return sections


def split_long_text(text: str, size: int, overlap: int) -> list[str]:
    """
    Split text longer than `size` characters at paragraph boundaries.
    Each new piece starts with the last `overlap` characters of the
    previous one (cut at a word boundary) so context is not lost.
    A single paragraph longer than `size` is kept whole.
    """
    if len(text) <= size:
        return [text]

    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    pieces: list[str] = []
    current = ""

    for paragraph in paragraphs:
        if current and len(current) + 2 + len(paragraph) > size:
            pieces.append(current)
            tail = current[-overlap:].split(" ", 1)[-1] if overlap else ""
            current = f"{tail}\n\n{paragraph}" if tail else paragraph
        else:
            current = f"{current}\n\n{paragraph}" if current else paragraph

    if current:
        pieces.append(current)

    return pieces


def chunk_document(document: KnowledgeDocument, size: int, overlap: int) -> list[Chunk]:
    """
    One chunk per '## ' section (split further only if too long).
    Each chunk's text starts with 'Title > Section' so its embedding
    carries the document context even when retrieved alone.
    """
    title = document.metadata["title"]
    chunks: list[Chunk] = []

    for heading, text in split_sections(document.body):
        for piece in split_long_text(text, size, overlap):
            chunks.append(
                Chunk(
                    source=document.source,
                    chunk_index=len(chunks),
                    section=heading,
                    text=f"{title} > {heading}\n\n{piece}",
                    metadata=document.metadata,
                    content_hash=document.content_hash,
                )
            )

    return chunks