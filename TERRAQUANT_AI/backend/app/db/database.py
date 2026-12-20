"""SQLAlchemy 2.0 database engine and session management.

Uses DATABASE_URL from environment when configured (e.g. PostgreSQL + PostGIS:
`postgresql+psycopg://user:pass@localhost:5432/terraquant`). Defaults to a local
SQLite development database when PostgreSQL is not configured.
"""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings

is_sqlite = settings.database_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if is_sqlite else {}

engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    future=True,
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    pass


def get_db_engine_label() -> dict[str, str | bool]:
    if is_sqlite:
        return {
            "dialect": "sqlite",
            "productionPostgresConnected": False,
            "note": (
                "Running on local SQLite development database (terraquant_dev.db). "
                "PostgreSQL/PostGIS is not currently configured; set DATABASE_URL to connect PostgreSQL."
            ),
        }
    return {
        "dialect": settings.database_url.split("://", 1)[0],
        "productionPostgresConnected": settings.database_url.startswith("postgresql"),
        "note": "Connected via configured DATABASE_URL.",
    }


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
