"""
LangGraph checkpointer factory.

Builds a SqliteSaver or PostgresSaver based on DATABASE_URL.
"""

import logging
import sqlite3
from pathlib import Path

from sqlalchemy.engine import URL

from app.persistence.database import get_database_url, get_pool_max_size

logger = logging.getLogger(__name__)


def _create_sqlite_checkpointer(url: URL):
    from langgraph.checkpoint.sqlite import SqliteSaver

    db_path = url.database
    if not db_path or db_path == ":memory:":
        raise ValueError("SQLite checkpoints require a file path in DATABASE_URL")

    Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    conn = sqlite3.connect(db_path, check_same_thread=False, timeout=30)
    # WAL lets readers and the writer work at the same time.
    conn.execute("PRAGMA journal_mode=WAL")

    saver = SqliteSaver(conn)
    saver.setup()
    return saver


def _create_postgres_checkpointer(url: URL):
    try:
        from langgraph.checkpoint.postgres import PostgresSaver
        from psycopg.rows import dict_row
        from psycopg_pool import ConnectionPool
    except ImportError as exc:
        raise RuntimeError(
            "PostgreSQL checkpoints require: "
            "pip install langgraph-checkpoint-postgres 'psycopg[binary]' psycopg-pool"
        ) from exc

    # psycopg expects a plain postgresql:// connection string.
    conninfo = url.set(drivername="postgresql").render_as_string(
        hide_password=False
    )

    pool = ConnectionPool(
        conninfo=conninfo,
        max_size=get_pool_max_size(),
        kwargs={
            "autocommit": True,
            "prepare_threshold": 0,
            "row_factory": dict_row,
        },
        open=True,
    )

    saver = PostgresSaver(pool)
    saver.setup()
    return saver


def create_checkpointer():
    url = get_database_url()
    backend = url.get_backend_name()

    logger.info("Initializing LangGraph checkpointer (backend=%s)", backend)

    if backend == "sqlite":
        return _create_sqlite_checkpointer(url)

    if backend == "postgresql":
        return _create_postgres_checkpointer(url)

    raise ValueError(f"Unsupported checkpoint backend: {backend}")


checkpointer = create_checkpointer()