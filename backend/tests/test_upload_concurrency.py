import threading

import httpx
import pytest
from fastapi import FastAPI

from app.routers import phase5, voice


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "route,adapter,path,field,mime,fallback",
    [
        (voice, "transcribe", "/voice/transcribe", "audio", "audio/webm", "tiles"),
        (phase5, "parse_soil_card", "/soil-card/parse", "image", "image/jpeg", "manual"),
    ],
)
async def test_provider_upload_runs_off_event_loop(
    monkeypatch, route, adapter, path, field, mime, fallback
):
    app = FastAPI()
    app.include_router(route.router)
    event_loop_thread = threading.get_ident()

    def provider(content, *args):
        assert content == b"fixture"
        assert threading.get_ident() != event_loop_thread
        return {"fallback": fallback}

    monkeypatch.setattr(route, adapter, provider)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.post(path, files={field: ("fixture", b"fixture", mime)})
    assert response.status_code == 200
    assert response.json() == {"fallback": fallback}
