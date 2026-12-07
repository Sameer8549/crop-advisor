"""Weather observations only; no inference about sowing suitability.

Contract checked against https://open-meteo.com/en/docs on 2026-12-07.
"""

import math
import time
from collections import OrderedDict
from copy import deepcopy
from datetime import date, timedelta
from threading import Lock

import httpx

SOURCE = "https://open-meteo.com/"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
CACHE_TTL = 900
CACHE_LIMIT = 128
TIMEOUT_SECONDS = 4.0
_cache: OrderedDict = OrderedDict()
_lock = Lock()


def get_forecast(lat: float, lon: float) -> dict | None:
    if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("Coordinates must be finite WGS84 latitude/longitude")
    key = (lat, lon)
    with _lock:
        cached = _cache.get(key)
        if cached and time.monotonic() - cached[0] < CACHE_TTL:
            _cache.move_to_end(key)
            return deepcopy(cached[1])
        _cache.pop(key, None)
    try:
        response = httpx.get(
            FORECAST_URL,
            params={
                "latitude": lat,
                "longitude": lon,
                "daily": "precipitation_sum",
                "forecast_days": 7,
                "timezone": "auto",
                "precipitation_unit": "mm",
            },
            timeout=TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        payload = response.json()
        dates = payload["daily"]["time"]
        amounts = payload["daily"]["precipitation_sum"]
        if (
            len(dates) != 7
            or len(amounts) != 7
            or payload["daily_units"]["precipitation_sum"] != "mm"
            or not isinstance(payload["timezone"], str)
            or not payload["timezone"]
        ):
            return None
        days = []
        first = date.fromisoformat(dates[0])
        for index, (day, mm) in enumerate(zip(dates, amounts, strict=True)):
            if (
                date.fromisoformat(day) != first + timedelta(days=index)
                or isinstance(mm, bool)
                or not isinstance(mm, int | float)
                or not math.isfinite(mm)
                or mm < 0
            ):
                return None
            days.append(
                {"date": day, "precipitation_mm": mm, "label": "rain-expected" if mm > 0 else "dry"}
            )
        result = {"days": days, "timezone": payload["timezone"], "source": SOURCE}
    except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):
        return None
    with _lock:
        _cache[key] = (time.monotonic(), result)
        _cache.move_to_end(key)
        while len(_cache) > CACHE_LIMIT:
            _cache.popitem(last=False)
    return deepcopy(result)
