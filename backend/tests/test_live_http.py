from __future__ import annotations

import asyncio
import os
import statistics
import time

import httpx
import pytest

pytestmark = pytest.mark.live


def _base_url() -> str:
    return os.environ.get("LIVE_API_BASE_URL", "http://127.0.0.1:8000")


async def _get(path: str) -> httpx.Response:
    async with httpx.AsyncClient(base_url=_base_url(), timeout=30) as client:
        return await client.get(path)


def _server_or_skip() -> None:
    try:
        response = asyncio.run(_get("/health"))
    except httpx.HTTPError as exc:
        pytest.skip(f"live HTTP test skipped: server unavailable ({type(exc).__name__})")
    if response.status_code == 502:
        pytest.skip("live HTTP test skipped: server unavailable (502)")


def test_real_http_contracts() -> None:
    _server_or_skip()
    response = asyncio.run(_get("/health"))
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    crops = asyncio.run(_get("/crops"))
    assert crops.status_code == 200 and crops.json()

    async def exercise() -> None:
        async with httpx.AsyncClient(base_url=_base_url(), timeout=30) as client:
            valid = {"soil": "black", "season": "kharif", "rain": "medium", "water": "rainfed"}
            recommendation = await client.post("/recommend", json=valid)
            assert recommendation.status_code == 200
            bad = await client.post("/recommend", json={**valid, "soil": "unknown"})
            assert bad.status_code == 422
            feedback = await client.post(
                "/feedback", json={"anon_id": "live-test", "crop_id": "rice", "outcome": "okay"}
            )
            assert feedback.status_code == 200
            stats = await client.get("/stats")
            assert stats.status_code == 200 and "counts" in stats.json()

    asyncio.run(exercise())


def test_recommend_load_latency() -> None:
    _server_or_skip()

    async def load() -> list[float]:
        payload = {"soil": "black", "season": "kharif", "rain": "medium", "water": "rainfed"}

        async def one(client: httpx.AsyncClient) -> tuple[float, int]:
            start = time.perf_counter()
            response = await client.post("/recommend", json=payload)
            return (time.perf_counter() - start) * 1000, response.status_code

        async with httpx.AsyncClient(base_url=_base_url(), timeout=30) as client:
            results = await asyncio.gather(*(one(client) for _ in range(50)))
        errors = [status for _, status in results if status != 200]
        assert not errors
        latencies = sorted(latency for latency, _ in results)
        print(
            f"load_calls=50 p50_ms={statistics.median(latencies):.2f} "
            f"p95_ms={latencies[47]:.2f} errors=0"
        )

    asyncio.run(load())
