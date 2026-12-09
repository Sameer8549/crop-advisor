from __future__ import annotations

import asyncio
import json
import time

import httpx
import pytest

from app.services import soil_card as soil

VALUES = {"n": 90, "p": 42, "k": 43, "ph": 6.5}
NOTES = {field: {"confidence": 0.95} for field in VALUES}


@pytest.fixture
def transport(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "test-secret")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    original = httpx.AsyncClient

    def install(handler):
        monkeypatch.setattr(
            soil.httpx,
            "AsyncClient",
            lambda **kwargs: original(
                transport=httpx.MockTransport(handler), verify=False, trust_env=False, **kwargs
            ),
        )

    return install


@pytest.mark.parametrize("bad", [True, "12", float("nan"), float("inf"), -1, [], {}])
@pytest.mark.parametrize("field", ["n", "p", "k", "ph"])
def test_strict_numeric_fields(bad, field):
    result = soil._strict_result({**VALUES, field: bad}, NOTES)
    assert result[field] is None
    assert field in result["confidence"]["uncertain"]
    assert result["confidence"]["overall"] == 0


@pytest.mark.parametrize("score", [True, "1", -0.1, 1.1, float("nan"), float("inf"), None])
def test_bad_confidence_is_uncertain(score):
    result = soil._strict_result(VALUES, {"n": {"confidence": score}})
    assert result["confidence"]["overall"] == 0
    assert set(result["confidence"]["uncertain"]) == set(VALUES)


def test_missing_fields_and_unknown_fields():
    assert soil._strict_result({})["n"] is None
    with pytest.raises(soil.SoilCardError):
        soil._strict_result({**VALUES, "invented": 3})
    assert soil._strict_result(VALUES, NOTES)["confidence"]["overall"] == 0.95


@pytest.mark.parametrize("state", ["completed", "partially_completed"])
def test_documented_sarvam_multipart_status_and_results(transport, state):
    seen = []

    def handle(request):
        seen.append(request)
        assert request.headers["api-subscription-key"] == "test-secret"
        if request.method == "POST":
            assert request.url == soil.SARVAM_EXTRACT_URL
            content = request.content.decode()
            assert 'name="schema"' in content and 'name="file"' in content
            assert 'filename="soil-card.png"' in content
            assert "private-farmer" not in content
            for value in ["en-IN", "json", "basic"]:
                assert value in content
            return httpx.Response(200, json={"job_id": "job-123"})
        if str(request.url).endswith("/results"):
            return httpx.Response(200, json={"result": VALUES, "annotations": NOTES})
        return httpx.Response(200, json={"status": state})

    transport(handle)
    result = soil._sarvam_extract(b"image", "private-farmer.png", "image/png")
    assert result["n"] == 90
    assert result["confidence"] == {"overall": 0.95, "uncertain": []}
    assert [request.method for request in seen] == ["POST", "GET", "GET"]
    assert str(seen[1].url).endswith("/job/job-123/status")


@pytest.mark.parametrize("payload", [{"job_id": "../bad"}, {"job_id": "https://evil"}, {}])
def test_invalid_job_never_followed(transport, payload):
    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(200, json=payload)

    transport(handle)
    with pytest.raises(soil.SoilCardError):
        soil._sarvam_extract(b"image", "card.png", "image/png")
    assert len(calls) == 1


@pytest.mark.parametrize("state", ["failed", "rejected", "unknown"])
def test_failed_job_never_downloaded(transport, state):
    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(200, json={"job_id": "job", "status": state})

    transport(handle)
    with pytest.raises(soil.SoilCardError, match="job failed"):
        soil._sarvam_extract(b"image", "card.png", "image/png")
    assert len(calls) == 2


def test_poll_cap_no_resubmission(transport, monkeypatch):
    calls = []

    async def no_wait(*args):
        pass

    monkeypatch.setattr(soil.asyncio, "sleep", no_wait)

    def handle(request):
        calls.append(request)
        return httpx.Response(200, json={"job_id": "job", "status": "pending"})

    transport(handle)
    with pytest.raises(soil.SoilCardError, match="polling limit"):
        soil._sarvam_extract(b"image", "card.png", "image/png")
    assert len(calls) == 1 + soil.MAX_STATUS_CALLS
    assert sum(r.method == "POST" for r in calls) == 1


def test_groq_vision_request(transport, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")

    def handler(request):
        assert request.url == soil.GROQ_URL
        assert request.headers["Authorization"] == "Bearer test-key"
        body = json.loads(request.content)
        assert body["response_format"] == {"type": "json_object"}
        image = body["messages"][0]["content"][1]["image_url"]["url"]
        assert image.startswith("data:image/png;base64,")
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "finish_reason": "stop",
                        "message": {"content": '{"n":20,"p":10,"k":30,"ph":7}'},
                    }
                ]
            },
        )

    transport(handler)
    result = soil._groq_extract(b"image", "image/png")
    assert result["n"] == 20
    assert result["ph"] == 7


@pytest.mark.parametrize(
    "content",
    [b"not json", b"[]", b"x" * (soil.MAX_RESPONSE_BYTES + 1)],
    ids=["invalid-json", "wrong-shape", "oversized-response"],
)
def test_bad_or_oversized_response_is_safe(transport, content, caplog):
    transport(lambda request: httpx.Response(200, content=content))
    with pytest.raises(soil.SoilCardError) as error:
        soil._sarvam_extract(b"image", "card.png", "image/png")
    assert "test-secret" not in str(error.value)
    assert not caplog.text


def test_http_failure_sanitized(transport, caplog):
    transport(lambda request: httpx.Response(403, text="test-secret farmer-data"))
    with pytest.raises(soil.SoilCardError, match="HTTP 403") as error:
        soil._sarvam_extract(b"image", "card.png", "image/png")
    assert "test-secret" not in str(error.value)
    assert "farmer-data" not in str(error.value)
    assert not caplog.text


@pytest.mark.parametrize(
    "image,mime",
    [(b"", "image/png"), (b"x", "text/plain"), (b"x" * (soil.MAX_IMAGE_BYTES + 1), "image/png")],
)
def test_input_limit_prevents_calls(image, mime):
    def unexpected(*args):
        pytest.fail("invalid input reached provider")

    assert soil.parse_soil_card(image, "card", mime, sarvam_call=unexpected) == {
        "fallback": "manual"
    }


def test_one_deadline_includes_sarvam_and_groq(transport, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "groq-test-secret")
    monkeypatch.setattr(soil, "TOTAL_TIMEOUT", 1.0)
    deadlines = []
    cancelled = []

    async def sarvam(image, filename, mime, deadline):
        deadlines.append(deadline)
        await asyncio.sleep(0)
        raise soil.SoilCardError("forced failure")

    async def groq(image, mime, deadline):
        deadlines.append(deadline)
        try:
            await asyncio.sleep(5)
        finally:
            cancelled.append(True)

    monkeypatch.setattr(soil, "_sarvam_async", sarvam)
    monkeypatch.setattr(soil, "_groq_async", groq)
    started = time.monotonic()
    assert soil.parse_soil_card(b"image", "card.png", "image/png") == {"fallback": "manual"}
    assert time.monotonic() - started < 3
    assert len(deadlines) == 2 and deadlines[0] == deadlines[1]
    assert cancelled == [True]


@pytest.mark.parametrize("stage", ["submit", "poll", "results"])
def test_deadline_cancels_every_network_stage(transport, monkeypatch, stage):
    monkeypatch.setattr(soil, "TOTAL_TIMEOUT", 1.0)
    cancelled = []

    async def handle(request):
        current = (
            "submit"
            if request.method == "POST"
            else "results"
            if str(request.url).endswith("/results")
            else "poll"
        )
        if current == stage:
            try:
                await asyncio.sleep(5)
            finally:
                cancelled.append(current)
        return httpx.Response(200, json={"job_id": "job", "status": "completed"})

    transport(handle)
    assert soil.parse_soil_card(b"image", "card.png", "image/png") == {"fallback": "manual"}
    assert cancelled == [stage]


@pytest.mark.asyncio
async def test_sync_service_works_inside_existing_route_loop(transport):
    def handle(request):
        return httpx.Response(
            200,
            json={"job_id": "job", "status": "completed", "result": VALUES, "annotations": NOTES},
        )

    transport(handle)
    assert soil.parse_soil_card(b"image", "card.png", "image/png")["n"] == 90


def test_invalid_injected_result_gets_manual_fallback(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    invalid = {**VALUES, "n": True, "confidence": {"overall": 1, "uncertain": []}}
    assert soil.parse_soil_card(
        b"image", "card.png", "image/png", sarvam_call=lambda *args: invalid
    ) == {"fallback": "manual"}


@pytest.mark.parametrize(
    ("status", "retry_after"),
    [(429, None), (429, "120"), (503, None), (None, None)],
)
def test_groq_failure_returns_manual_without_retry(transport, monkeypatch, status, retry_after):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    requests = []

    def handle(request):
        requests.append(str(request.url))
        if str(request.url) == soil.SARVAM_EXTRACT_URL:
            return httpx.Response(503)
        assert str(request.url) == soil.GROQ_URL
        if status is None:
            raise httpx.ReadTimeout("internal provider detail", request=request)
        headers = {"Retry-After": retry_after} if retry_after else {}
        return httpx.Response(status, headers=headers, text="internal provider detail")

    transport(handle)
    assert soil.parse_soil_card(b"image", "card.png", "image/png") == {"fallback": "manual"}
    assert requests == [soil.SARVAM_EXTRACT_URL, soil.GROQ_URL]
