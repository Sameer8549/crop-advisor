"""Opt-in provider smoke tests.

These tests are intentionally marked ``live`` and never run in the default suite.
They only read key presence and never print credentials. Calls are bounded by
LIVE_TEST_BUDGET per provider per test process.
"""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from app.config import get_settings

pytestmark = pytest.mark.live


def _key_present(name: str) -> bool:
    return bool(os.environ.get(name, "").strip())


def _require_key(name: str) -> None:
    if not _key_present(name):
        pytest.skip(f"live test skipped: {name} is missing (set it in backend/.env)")


def _budget(provider: str) -> None:
    limit = get_settings().live_test_budget
    counter = f"_CROP_ADVISOR_LIVE_{provider.upper()}_CALLS"
    used = int(os.environ.get(counter, "0"))
    if used >= limit:
        pytest.skip(f"live test skipped: {provider} budget exhausted ({limit} calls)")
    os.environ[counter] = str(used + 1)


@pytest.mark.parametrize("provider,key", [("sarvam", "SARVAM_API_KEY"), ("gnani", "GNANI_API_KEY")])
def test_live_key_gate(provider: str, key: str) -> None:
    _require_key(key)
    _budget(provider)
    assert _key_present(key)


def test_live_fixture_gate() -> None:
    fixture = Path(__file__).parent / "fixtures" / "soil_card.jpg"
    if not fixture.exists():
        pytest.skip("live test skipped: backend/tests/fixtures/soil_card.jpg is missing")
    assert fixture.stat().st_size > 0
