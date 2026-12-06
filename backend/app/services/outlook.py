from __future__ import annotations

import time
from datetime import date
from typing import Any

import httpx

from app.schemas import Season

ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
SEASON_MONTHS = {
    Season.KHARIF: {6, 7, 8, 9, 10},
    Season.RABI: {1, 2, 3, 11, 12},
    Season.ZAID: {3, 4, 5, 6},
}
_cache: dict[tuple[float, float, str], tuple[float, dict[str, Any]]] = {}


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
    key = (round(lat, 2), round(lon, 2), season.value)
    current = time.time() if now is None else now
    cached = _cache.get(key)
    if cached and current - cached[0] < 24 * 60 * 60:
        return cached[1]
    try:
        payload = fetcher(key[0], key[1])
        dates = payload["daily"]["time"]
        precipitation = payload["daily"]["precipitation_sum"]
        months = SEASON_MONTHS[season]
        totals: dict[int, float] = {}
        for day, value in zip(dates, precipitation, strict=False):
            if value is not None and date.fromisoformat(day).month in months:
                year = date.fromisoformat(day).year
                totals[year] = totals.get(year, 0.0) + float(value)
        if not totals:
            return None
        average = round(sum(totals.values()) / len(totals), 1)
        result = {"mm": average, "band": _band(average), "years": len(totals)}
        _cache[key] = (current, result)
        return result
    except Exception:
        return None
