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
    parsed = SoilCardParseResult.model_validate(result, strict=True)
    values = {field: getattr(parsed, field) for field in FIELDS}
    assert values == dict.fromkeys(FIELDS), "provider fabricated values on blank NCERT card"
    assert set(parsed.confidence.uncertain) == set(FIELDS)
    assert parsed.confidence.overall == 0
    if provider == "gemini":
        assert parsed.confidence.overall == 0
        assert set(parsed.confidence.uncertain) == set(FIELDS)
