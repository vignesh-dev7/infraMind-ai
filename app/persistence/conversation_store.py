"""
Conversation metadata store.

Stores conversation metadata (title, timestamps) separately from
LangGraph checkpoint tables. The backend is selected by DATABASE_URL.
"""

from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    MetaData,
    String,
    Table,
    create_engine,
    delete,
    func,
    insert,
    select,
    update,
)
from sqlalchemy.exc import IntegrityError

from app.persistence.database import (
    get_database_url,
    get_pool_max_size,
    normalize_database_url,
)


DEFAULT_TITLE = "New conversation"
TITLE_MAX_LENGTH = 60

metadata = MetaData()

conversations = Table(
    "conversations",
    metadata,
    Column("session_id", String(128), primary_key=True),
    Column("title", String(255), nullable=False),
    # ISO-8601 UTC strings with fixed microsecond precision,
    # so they sort correctly as text on every database.
    Column("created_at", String(32), nullable=False),
    Column("updated_at", String(32), nullable=False, index=True),
)


class ConversationExistsError(Exception):
    """Raised when creating a conversation whose session_id already exists."""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def make_title(message: str | None) -> str:
    """Build a short title from a user message."""
    text = " ".join((message or "").split())

    if not text:
        return DEFAULT_TITLE

    if len(text) <= TITLE_MAX_LENGTH:
        return text

    return text[: TITLE_MAX_LENGTH - 1].rstrip() + "…"


class ConversationStore:
    """CRUD operations for conversation metadata."""

    def __init__(self, database_url: str | None = None):
        url = (
            normalize_database_url(database_url)
            if database_url
            else get_database_url()
        )

        engine_kwargs = {"pool_pre_ping": True}

        if url.get_backend_name() == "sqlite":
            # FastAPI runs sync endpoints in a thread pool.
            engine_kwargs["connect_args"] = {
                "check_same_thread": False,
                "timeout": 30,
            }
        else:
            engine_kwargs["pool_size"] = get_pool_max_size()

        self._engine = create_engine(url, **engine_kwargs)
        metadata.create_all(self._engine)

    def create(self, session_id: str, title: str | None = None) -> dict:
        now = _now()
        record = {
            "session_id": session_id,
            "title": (title or "").strip() or DEFAULT_TITLE,
            "created_at": now,
            "updated_at": now,
        }

        try:
            with self._engine.begin() as conn:
                conn.execute(insert(conversations).values(**record))
        except IntegrityError as exc:
            raise ConversationExistsError(session_id) from exc

        return record

    def get(self, session_id: str) -> dict | None:
        with self._engine.connect() as conn:
            row = conn.execute(
                select(conversations).where(
                    conversations.c.session_id == session_id
                )
            ).first()

        return dict(row._mapping) if row else None

    def list_conversations(self, limit: int = 50, offset: int = 0) -> list[dict]:
        stmt = (
            select(conversations)
            .order_by(conversations.c.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )

        with self._engine.connect() as conn:
            rows = conn.execute(stmt).all()

        return [dict(row._mapping) for row in rows]

    def count(self) -> int:
        with self._engine.connect() as conn:
            return conn.execute(
                select(func.count()).select_from(conversations)
            ).scalar_one()

    def touch(self, session_id: str, message: str | None = None) -> dict:
        """
        Record activity on a conversation.

        - Existing conversation: update updated_at. If it still has the
          default title, replace it with a title from the message.
        - Unknown conversation: create it, titled from the message.
        """
        now = _now()

        with self._engine.begin() as conn:
            result = conn.execute(
                update(conversations)
                .where(conversations.c.session_id == session_id)
                .values(updated_at=now)
            )

            if result.rowcount and message:
                conn.execute(
                    update(conversations)
                    .where(
                        conversations.c.session_id == session_id,
                        conversations.c.title == DEFAULT_TITLE,
                    )
                    .values(title=make_title(message))
                )

        if not result.rowcount:
            try:
                self.create(session_id, make_title(message))
            except ConversationExistsError:
                # Another request created it at the same time.
                return self.touch(session_id, message)

        return self.get(session_id)

    def rename(self, session_id: str, title: str) -> dict | None:
        with self._engine.begin() as conn:
            result = conn.execute(
                update(conversations)
                .where(conversations.c.session_id == session_id)
                .values(title=title.strip() or DEFAULT_TITLE, updated_at=_now())
            )

        return self.get(session_id) if result.rowcount else None

    def delete(self, session_id: str) -> bool:
        with self._engine.begin() as conn:
            result = conn.execute(
                delete(conversations).where(
                    conversations.c.session_id == session_id
                )
            )

        return bool(result.rowcount)


conversation_store = ConversationStore()
