import sqlite3

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field

from app.config import get_settings
from app.services.feedback import _connect

router = APIRouter()


class FieldSync(BaseModel):
    model_config = ConfigDict(extra="forbid")

    anon_id: str = Field(min_length=1, max_length=128)
    field_id: str = Field(min_length=1, max_length=128)
    soil: str = Field(min_length=1, max_length=80)
    crop_id: str = Field(min_length=1, max_length=80)
    fit: str = Field(min_length=1, max_length=80)
    saved_at: str = Field(min_length=1, max_length=80)


def store_field(connection: sqlite3.Connection, record: FieldSync) -> None:
    connection.execute(
        "CREATE TABLE IF NOT EXISTS field_snapshots ("
        "anon_id TEXT NOT NULL, field_id TEXT NOT NULL, soil TEXT NOT NULL, "
        "crop_id TEXT NOT NULL, fit TEXT NOT NULL, saved_at TEXT NOT NULL, "
        "PRIMARY KEY (anon_id, field_id))"
    )
    connection.execute(
        "INSERT INTO field_snapshots VALUES (?, ?, ?, ?, ?, ?) "
        "ON CONFLICT(anon_id, field_id) DO UPDATE SET "
        "soil=excluded.soil, crop_id=excluded.crop_id, "
        "fit=excluded.fit, saved_at=excluded.saved_at",
        tuple(record.model_dump().values()),
    )
    connection.commit()


@router.post("/fields/sync")
def sync_field(record: FieldSync):
    with _connect(get_settings().db_path) as connection:
        store_field(connection, record)
    return {"saved": True}
