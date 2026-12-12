"""SQLAlchemy engine, session factory, declarative base and safe migrations."""
from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import DATABASE_URL


class Base(DeclarativeBase):
    pass


IS_SQLITE = DATABASE_URL.startswith("sqlite")
connect_args = {"check_same_thread": False} if IS_SQLITE else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args, future=True)


if IS_SQLITE:

    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
        """SQLite ignores foreign keys unless enabled on every connection."""
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys=ON")
        finally:
            cursor.close()


SessionLocal = sessionmaker(
    bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
)


def get_db() -> Generator[Session, None, None]:
    """Yield a request-scoped database session and always close it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _add_sqlite_column(table: str, column: str, definition: str) -> None:
    try:
        with engine.begin() as connection:
            connection.execute(
                text(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
            )
    except OperationalError as exc:
        if "duplicate column" not in str(exc).lower():
            raise


def _migrate_sqlite_schema() -> None:
    """Apply small, forward-only upgrades without requiring Alembic."""
    if not IS_SQLITE:
        return
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return

    columns = {column["name"] for column in inspector.get_columns("users")}
    if "is_active" not in columns:
        _add_sqlite_column("users", "is_active", "BOOLEAN NOT NULL DEFAULT 1")
    if "token_version" not in columns:
        _add_sqlite_column("users", "token_version", "INTEGER NOT NULL DEFAULT 0")

    # Seeded synthetic viewers are collaborative-filter data, never real login
    # identities. Disable them and erase their shared, well-known password hash.
    with engine.begin() as connection:
        connection.execute(
            text(
                "UPDATE users SET is_active = 0, hashed_password = '!' "
                "WHERE email LIKE 'viewer%@cinematch.app'"
            )
        )


def init_db() -> None:
    from . import models  # noqa: F401  (register mapped classes)

    Base.metadata.create_all(bind=engine)
    _migrate_sqlite_schema()
