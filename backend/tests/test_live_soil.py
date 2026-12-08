"""Opt-in actual extraction; fixture existence is never provider evidence.

Public NCERT fixture is a BLANK card: all test-value cells are empty.
Positive extraction requires a real completed card with reviewed expected values.
Docs: https://docs.sarvam.ai/api/api-guides-tutorials/document-intelligence/how-to/extract
https://aistudio.google.com/api-reference/generate-content/generate-content
https://aistudio.google.com/docs/models/gemini-3.5-flash-lite
Doc-fetch evidence (2026-12-07): Sarvam .md pages returned web-tool
"not accessible via this tool"; approved urllib fetch returned HTTP 403 Forbidden.
HTML extraction, lifecycle and formats pages were accessible in web tool.
"""

from __future__ import annotations

import json
import math
import os
from pathlib import Path

import pytest

from app.schemas import SoilCardParseResult
from app.services import soil_card
from tests.test_live_providers import _budget, _require_key

pytestmark = pytest.mark.live
FIELDS = ("n", "p", "k", "ph")


@pytest.mark.parametrize(
    "provider,key", [("sarvam", "SARVAM_API_KEY"), ("gemini", "GEMINI_API_KEY")]
)
def test_actual_blank_soil_extraction(provider, key, monkeypatch):
    _require_key(key)
    path = Path(__file__).parent / "fixtures" / "soil_card.jpg"
    if not path.is_file():
        pytest.skip("public NCERT blank-card fixture is missing")
    image, filename, mime = path.read_bytes(), path.name, "image/jpeg"
    parsed = extract_with_budget(provider, image, filename, mime, monkeypatch)
    values = {field: getattr(parsed, field) for field in FIELDS}
    assert values == dict.fromkeys(FIELDS), "provider fabricated values on blank NCERT card"
    assert set(parsed.confidence.uncertain) == set(FIELDS)
    assert parsed.confidence.overall == 0


@pytest.mark.parametrize(
    "provider,key", [("sarvam", "SARVAM_API_KEY"), ("gemini", "GEMINI_API_KEY")]
)
def test_actual_completed_soil_extraction(provider, key, monkeypatch):
    fixtures = Path(__file__).parent / "fixtures"
    image = fixtures / "soil_card_completed.jpg"
    expected_file = fixtures / "soil_card_completed.expected.json"
    for path in (image, expected_file):
        if not path.is_file():
            pytest.skip(f"Missing independently reviewed fixture: {path}")
    _require_key(key)
    expected = json.loads(expected_file.read_text(encoding="utf-8"))
    assert set(expected) == set(FIELDS)
    assert all(type(v) in (int, float) and math.isfinite(v) for v in expected.values())
    assert 3 <= expected["ph"] <= 10
    parsed = extract_with_budget(
        provider, image.read_bytes(), image.name, "image/jpeg", monkeypatch
    )
    for field in FIELDS:
        assert getattr(parsed, field) == pytest.approx(expected[field], rel=0, abs=1e-6), field


def extract_with_budget(provider, image, filename, mime, monkeypatch):
    counter = f"_CROP_ADVISOR_LIVE_{provider.upper()}_SOIL_JOBS"
    used = int(os.environ.get(counter, "0"))
    if used >= 2:
        pytest.skip("soil extraction hard cap: two jobs per provider per process")
    os.environ[counter] = str(used + 1)
    request = soil_card._request

    async def budgeted_request(*args, **kwargs):
        # Count every submission, poll and results request, before transport.
        _budget(provider)
        return await request(*args, **kwargs)

    monkeypatch.setattr(soil_card, "_request", budgeted_request)
    try:
        result = (
            soil_card._sarvam_extract(image, filename, mime)
            if provider == "sarvam"
            else soil_card._gemini_extract(image, mime)
        )
    except Exception as error:
        # Adapter errors are fixed safe messages; never include raw response or credentials.
        message = str(error) if isinstance(error, soil_card.SoilCardError) else "adapter failed"
        pytest.fail(f"{provider} actual extraction failed: {message}", pytrace=False)
    return SoilCardParseResult.model_validate(result, strict=True)
