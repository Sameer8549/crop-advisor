import sqlite3

from app.routers.fields import FieldSync, store_field


def test_field_sync_is_idempotent_and_parameterized():
    record = FieldSync(
        anon_id="anonymous",
        field_id="one",
        soil="black",
        crop_id="rice",
        fit="Good fit",
        saved_at="2026-12-07",
    )
    with sqlite3.connect(":memory:") as connection:
        store_field(connection, record)
        store_field(
            connection,
            record.model_copy(update={"crop_id": "rice'); DROP TABLE field_snapshots;--"}),
        )
        rows = connection.execute("SELECT crop_id FROM field_snapshots").fetchall()
        assert len(rows) == 1
        assert rows[0][0].startswith("rice')")
