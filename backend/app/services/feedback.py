from __future__ import annotations

import sqlite3
from pathlib import Path


def _connect(db_path: str) -> sqlite3.Connection:
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path)
    connection.execute(
        "CREATE TABLE IF NOT EXISTS feedback ("
        "anon_id TEXT NOT NULL, crop_id TEXT NOT NULL, outcome TEXT NOT NULL, district TEXT, "
        "created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)"
    )
    connection.commit()
    return connection


def save_feedback(
    db_path: str, anon_id: str, crop_id: str, outcome: str, district: str | None
) -> None:
    with _connect(db_path) as connection:
        connection.execute(
            "INSERT INTO feedback (anon_id, crop_id, outcome, district) VALUES (?, ?, ?, ?)",
            (anon_id, crop_id, outcome, district),
        )
        connection.commit()


def aggregate_feedback(db_path: str) -> list[dict[str, str | int]]:
    with _connect(db_path) as connection:
        rows = connection.execute(
            "SELECT crop_id, outcome, COUNT(*) FROM feedback "
            "GROUP BY crop_id, outcome ORDER BY crop_id, outcome"
        ).fetchall()
    return [{"crop_id": row[0], "outcome": row[1], "count": row[2]} for row in rows]
