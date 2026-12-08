from __future__ import annotations

import math
import time
from collections import OrderedDict
from datetime import date
from threading import Lock
from typing import Any

import httpx

from app.schemas import Season

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
SEASON_MONTHS = {
    Season.KHARIF: {6, 7, 8, 9, 10},
    Season.RABI: {1, 2, 3, 11, 12},
    Season.ZAID: {3, 4, 5, 6},
}
_cache: OrderedDict[tuple[float, float], tuple[float, dict]] = OrderedDict()
_cache_lock = Lock()


def _fetch_archive(lat: float, lon: float) -> dict[str, Any]:
    end_year = date.today().year - 1
    response = httpx.get(
        ARCHIVE_URL,
        params={
            "latitude": lat,
            "longitude": lon,
            "start_date": f"{end_year - 6}-01-01",
            "end_date": f"{end_year}-12-31",
            "daily": "precipitation_sum",
            "timezone": "auto",
        },
        timeout=20.0,
    )
    response.raise_for_status()
    return response.json()


def _band(mm: float) -> str:
    if mm < 400:
        return "low"
    if mm <= 800:
        return "medium"
    return "high"


def get_outlook(
    lat: float,
    lon: float,
    season: Season,
    fetcher=_fetch_archive,
    now: float | None = None,
) -> dict[str, Any] | None:
    key = (round(lat, 2), round(lon, 2))
    current = time.time() if now is None else now
    with _cache_lock:
        cached = _cache.get(key)
        if cached and 0 <= current - cached[0] < 86400:
            _cache.move_to_end(key)
            return cached[1].get(season)
    try:
        daily = fetcher(*key)["daily"]
        totals: dict[Season, dict[int, float]] = {s: {} for s in Season}
        for day, value in zip(daily["time"], daily["precipitation_sum"], strict=True):
            if value is None:
                continue
            if type(value) not in (float, int) or not math.isfinite(value) or value < 0:
                return None
            observation = date.fromisoformat(day)
            for period, months in SEASON_MONTHS.items():
                if observation.month in months:
                    years = totals[period]
                    years[observation.year] = years.get(observation.year, 0.0) + value
        results = {}
        for period, yearly in totals.items():
            if len(yearly) == 7:
                mm = round(sum(yearly.values()) / 7, 1)
                results[period] = {"mm": mm, "band": _band(mm), "years": 7}
    except (httpx.HTTPError, KeyError, TypeError, ValueError, ArithmeticError):
        return None
    if len(results) == len(SEASON_MONTHS):
        with _cache_lock:
            _cache[key] = (current, results)
            _cache.move_to_end(key)
            if len(_cache) > 256:
                _cache.popitem(last=False)
    return results.get(season)
