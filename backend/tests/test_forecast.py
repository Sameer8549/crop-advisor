import os
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers import forecast as route
from app.services import forecast


@pytest.fixture(autouse=True)
def clean_cache(monkeypatch, request):
    forecast._cache.clear()
    if request.node.get_closest_marker("live"):
        return
    monkeypatch.setattr(forecast.httpx, "get", Mock(side_effect=AssertionError("No live calls")))


def payload():
    return {
        "timezone": "Asia/Kolkata",
        "daily_units": {"precipitation_sum": "mm"},
        "daily": {
            "time": [f"2026-12-{day:02}" for day in range(7, 14)],
            "precipitation_sum": [0, 0.1, 2, 0, 0, 1, 0],
        },
    }


def mock_payload(monkeypatch, data):
    getter = Mock(
        return_value=httpx.Response(
            200, json=data, request=httpx.Request("GET", forecast.FORECAST_URL)
        )
    )
    monkeypatch.setattr(forecast.httpx, "get", getter)
    return getter


def test_forecast_contract_and_cache(monkeypatch):
    getter = mock_payload(monkeypatch, payload())
    result = forecast.get_forecast(12, 77)
    assert len(result["days"]) == 7
    assert [d["label"] for d in result["days"]][:2] == ["dry", "rain-expected"]
    result["days"].clear()
    assert len(forecast.get_forecast(12, 77)["days"]) == 7
    assert getter.call_count == 1
    assert getter.call_args.kwargs["params"]["forecast_days"] == 7
    assert getter.call_args.kwargs["params"]["timezone"] == "auto"
    assert getter.call_args.kwargs["timeout"] == 4


def test_expiry_and_capacity(monkeypatch):
    getter = mock_payload(monkeypatch, payload())
    clock = Mock(return_value=0)
    monkeypatch.setattr(forecast.time, "monotonic", clock)
    forecast.get_forecast(12, 77)
    clock.return_value = forecast.CACHE_TTL
    forecast.get_forecast(12, 77)
    assert getter.call_count == 2
    monkeypatch.setattr(forecast, "CACHE_LIMIT", 2)
    forecast.get_forecast(13, 77)
    forecast.get_forecast(14, 77)
    assert len(forecast._cache) == 2
    assert (12, 77) not in forecast._cache


@pytest.mark.parametrize("lat,lon", [(91, 0), (0, -181), (float("nan"), 0), (0, float("inf"))])
def test_invalid_coordinates(lat, lon):
    with pytest.raises(ValueError):
        forecast.get_forecast(lat, lon)


@pytest.mark.parametrize("amount", [None, -1, "2", True])
def test_bad_amount_hidden(monkeypatch, amount):
    data = deepcopy(payload())
    data["daily"]["precipitation_sum"][0] = amount
    mock_payload(monkeypatch, data)
    assert forecast.get_forecast(12, 77) is None
    assert not forecast._cache


@pytest.mark.parametrize("data", [{}, {"daily": None}, {"daily": {"time": []}}])
def test_malformed_hidden(monkeypatch, data):
    mock_payload(monkeypatch, data)
    assert forecast.get_forecast(12, 77) is None


def test_timeout_hidden(monkeypatch):
    monkeypatch.setattr(forecast.httpx, "get", Mock(side_effect=httpx.ReadTimeout("offline")))
    assert forecast.get_forecast(12, 77) is None


def test_router_flag_and_coordinates(monkeypatch):
    app = FastAPI()
    app.include_router(route.router)
    client = TestClient(app)
    fetcher = Mock(return_value=payload())
    monkeypatch.setattr(route, "get_forecast", fetcher)
    settings = SimpleNamespace(feature_sowing_forecast=False)
    monkeypatch.setattr(route, "get_settings", lambda: settings)
    assert client.get("/forecast?lat=12&lon=77").json() is None
    fetcher.assert_not_called()
    settings.feature_sowing_forecast = True
    assert client.get("/forecast?lat=12&lon=77").status_code == 200
    fetcher.assert_called_once_with(12, 77)
    for coordinates in ["lat=91&lon=0", "lat=nan&lon=0", "lat=0&lon=inf", "lat=0"]:
        assert client.get(f"/forecast?{coordinates}").status_code == 422


@pytest.mark.live
@pytest.mark.parametrize(
    "lat,lon",
    [
        pytest.param(12.97, 77.59, id="bengaluru"),
        pytest.param(12.30, 76.64, id="mysuru"),
        pytest.param(15.85, 74.50, id="belagavi"),
        pytest.param(17.33, 76.83, id="kalaburagi"),
        pytest.param(12.91, 74.86, id="mangaluru"),
        pytest.param(13.93, 75.57, id="shivamogga"),
        pytest.param(13.00, 76.10, id="hassan"),
        pytest.param(16.21, 77.34, id="raichur"),
    ],
)
def test_live_forecast_opt_in(lat, lon, monkeypatch):
    if os.environ.get("RUN_LIVE_FORECAST") != "1":
        pytest.skip("Set RUN_LIVE_FORECAST=1 to opt in")
    if os.environ.get("OPEN_METEO_DOCS_VERIFIED") != "2026-12-07":
        pytest.skip("Review current Open-Meteo docs and set OPEN_METEO_DOCS_VERIFIED=2026-12-07")
    from app.config import get_settings

    counter = "_CROP_ADVISOR_LIVE_OPEN_METEO_CALLS"
    used = int(os.environ.get(counter, "0"))
    if used >= get_settings().live_budget_open_meteo:
        pytest.skip("Open-Meteo live budget exhausted")
    os.environ[counter] = str(used + 1)
    india = timezone(timedelta(hours=5, minutes=30))
    start_date = datetime.now(india).date()
    result = forecast.get_forecast(lat, lon)
    assert result is not None
    assert len(result["days"]) == 7
    first = result["days"][0]["date"]
    assert first in {start_date.isoformat(), datetime.now(india).date().isoformat()}
    monkeypatch.setattr(forecast.httpx, "get", Mock(side_effect=AssertionError("Cache miss")))
    assert forecast.get_forecast(lat, lon) == result
