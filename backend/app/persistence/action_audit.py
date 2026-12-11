"""Record of every action that was approved or rejected."""

from sqlalchemy import Column, MetaData, String, Table, Text, insert, select, update
from sqlalchemy.exc import IntegrityError

from app.persistence.conversation_store import _now, conversation_store

metadata = MetaData()

action_audit = Table(
    "action_audit",
    metadata,
    # One row per tool call, so an approval can only be used once.
    Column("action_id", String(255), primary_key=True),
    Column("session_id", String(128), nullable=False),
    Column("cluster", String(255), nullable=False),
    Column("action", String(64), nullable=False),
    Column("namespace", String(255), nullable=False),
    Column("target", String(255), nullable=False),
    Column("summary", Text, nullable=False),
    Column("status", String(16), nullable=False),  # executing, succeeded, failed, rejected
    Column("message", Text, nullable=False),
    Column("created_at", String(32), nullable=False, index=True),
)

_engine = conversation_store._engine
metadata.create_all(_engine)


def claim(action_id: str, session_id: str, plan: dict, status: str) -> bool:
    """Record the decision. False if this action was already decided."""
    try:
        with _engine.begin() as conn:
            conn.execute(
                insert(action_audit).values(
                    action_id=action_id,
                    session_id=session_id,
                    status=status,
                    message="",
                    created_at=_now(),
                    **{k: plan[k] for k in ("cluster", "action", "namespace", "target", "summary")},
                )
            )
    except IntegrityError:
        return False
    return True


def finish(action_id: str, status: str, message: str) -> None:
    with _engine.begin() as conn:
        conn.execute(
            update(action_audit)
            .where(action_audit.c.action_id == action_id)
            .values(status=status, message=message)
        )


def recent(limit: int = 50) -> list[dict]:
    stmt = select(action_audit).order_by(action_audit.c.created_at.desc()).limit(limit)
    with _engine.connect() as conn:
        return [dict(row._mapping) for row in conn.execute(stmt)]
