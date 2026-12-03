"""
Central database configuration.

DATABASE_URL selects the storage backend for both conversation
metadata and LangGraph checkpoints.

Examples:
    sqlite:///inframind.sqlite
    postgresql://user:password@host:5432/inframind
"""

import os
from pathlib import Path

from sqlalchemy.engine import URL, make_url

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATABASE_URL = f"sqlite:///{PROJECT_ROOT / 'inframind.sqlite'}"

SUPPORTED_BACKENDS = ("sqlite", "postgresql")


def normalize_database_url(raw_url: str) -> URL:
    """Parse a database URL and apply consistent driver defaults."""
    raw_url = raw_url.strip()

    # Accept the common "postgres://" form.
    if raw_url.startswith("postgres://"):
        raw_url = "postgresql://" + raw_url[len("postgres://"):]

    url = make_url(raw_url)
    backend = url.get_backend_name()

    if backend not in SUPPORTED_BACKENDS:
        raise ValueError(
            f"Unsupported database backend '{backend}'. "
            f"Supported: {', '.join(SUPPORTED_BACKENDS)}"
        )

    # SQLAlchemy defaults to psycopg2; we standardize on psycopg 3,
    # which is also what the LangGraph Postgres checkpointer uses.
    if backend == "postgresql" and url.drivername == "postgresql":
        url = url.set(drivername="postgresql+psycopg")

    return url


def get_database_url() -> URL:
    return normalize_database_url(
        os.getenv("DATABASE_URL") or DEFAULT_DATABASE_URL
    )


def get_pool_max_size() -> int:
    return int(os.getenv("DB_POOL_MAX_SIZE", "10"))