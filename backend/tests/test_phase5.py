from datetime import date

from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import app
from app.schemas import Season
from app.services.outlook import get_outlook
from app.services.soil_card import parse_soil_card

client = TestClient(app)


def _archive_payload():
    return {
        "daily": {
            "time": [f"{year}-06-15" for year in range(date.today().year - 7, date.today().year)]
            + [f"{year}-12-15" for year in range(date.today().year - 7, date.today().year)],
            "precipitation_sum": [100.0] * 7 + [500.0] * 7,
        }
    }


def test_outlook_averages_seasonal_years_and_bands():
    result = get_outlook(
        12.345, 77.123, Season.KHARIF, fetcher=lambda lat, lon: _archive_payload(), now=1
    )
    assert result == {"mm": 100.0, "band": "low", "years": 7}


def test_switching_seasons_reuses_location_archive():
    from unittest.mock import Mock

    archive = Mock(return_value=_archive_payload())
    amounts = [
        get_outlook(15, 76, season, fetcher=archive, now=3)["mm"]
        for season in (Season.KHARIF, Season.RABI, Season.ZAID)
    ]
    assert amounts == [100, 500, 100]
    archive.assert_called_once_with(15, 76)


def test_outlook_returns_null_on_provider_failure():
    assert get_outlook(1, 2, Season.RABI, fetcher=lambda lat, lon: 1 / 0, now=2) is None


def test_soil_card_strict_result_and_uncertain_values():
    result = parse_soil_card(
        b"image",
        "card.png",
        "image/png",
        sarvam_call=lambda image, filename, content_type: {
            "n": 10,
            "p": 20,
            "k": 30,
            "ph": None,
            "confidence": {"overall": 0, "uncertain": ["ph"]},
        },
    )
    assert set(result) == {"n", "p", "k", "ph", "confidence"}
    assert result["ph"] is None
    assert "ph" in result["confidence"]["uncertain"]


def test_soil_card_fallback():
    result = parse_soil_card(b"image", "card.png", "image/png", sarvam_call=lambda *args: 1 / 0)
    assert result == {"fallback": "manual"}


def test_feedback_and_aggregate_counts(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "feedback.sqlite3"))
    get_settings.cache_clear()
    assert client.post(
        "/feedback", json={"anon_id": "anon-1", "crop_id": "rice", "outcome": "great"}
    ).json() == {"saved": True}
    assert (
        client.post(
            "/feedback",
            json={
                "anon_id": "anon-2",
                "crop_id": "rice",
                "outcome": "great",
                "district": "Bengaluru",
            },
        ).status_code
        == 200
    )
    stats = client.get("/stats").json()
    assert stats == {"counts": [{"crop_id": "rice", "outcome": "great", "count": 2}]}


def test_outlook_route_failure_is_null(monkeypatch):
    monkeypatch.setattr("app.routers.phase5.get_outlook", lambda *args: None)
    assert client.get("/outlook?lat=12&lon=77&season=kharif").json() is None
