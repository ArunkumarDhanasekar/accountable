import os
from pathlib import Path
from typing import Any

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)

DEFAULT_DB_PATH = "data/accountable.db"

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500), nullable=True),
    Column("industry", String(100), nullable=True),
    Column("notes", Text, nullable=True),
    Column("created_at", DateTime(timezone=False), nullable=False),
    Column("updated_at", DateTime(timezone=False), nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=True),
    Column("name", String(200), nullable=False),
    Column("status", String(20), nullable=False),
    Column("email", String(255), nullable=True),
    Column("phone", String(50), nullable=True),
    Column("job_title", String(120), nullable=True),
    Column("created_at", DateTime(timezone=False), nullable=False),
    Column("updated_at", DateTime(timezone=False), nullable=False),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("organization_id", Integer, ForeignKey("organizations.id"), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=True),
    Column("name", String(200), nullable=False),
    Column("stage", String(30), nullable=False),
    Column("value_usd", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=True),
    Column("board_position", Float, nullable=False),
    Column("created_at", DateTime(timezone=False), nullable=False),
    Column("updated_at", DateTime(timezone=False), nullable=False),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True, autoincrement=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), nullable=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), nullable=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime(timezone=False), nullable=False),
    Column("follow_up_date", Date, nullable=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    Column("created_at", DateTime(timezone=False), nullable=False),
    Column("updated_at", DateTime(timezone=False), nullable=False),
)


def get_db_path() -> str:
    return os.environ.get("ACCOUNTABLE_DB_PATH") or DEFAULT_DB_PATH


def create_db_engine(db_path: str | None = None) -> Engine:
    resolved = Path(db_path or get_db_path())
    resolved.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        f"sqlite:///{resolved}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _enable_foreign_keys(dbapi_connection: Any, _connection_record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def init_db(engine: Engine) -> None:
    metadata.create_all(engine)
