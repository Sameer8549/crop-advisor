"""Opt-in provider smoke tests.

These tests are intentionally marked ``live`` and never run in the default suite.
They only read key presence and never print credentials. Calls are bounded by
LIVE_TEST_BUDGET per provider per test process.
"""

from __future__ import annotations

import io
import json
import os
import re
import time
import wave
from pathlib import Path

import pytest

from app.config import get_settings
from app.schemas import Season
from app.services.matcher import match_transcript
from app.services.outlook import _fetch_archive, get_outlook
from app.services.stt import _gnani_transcribe, _sarvam_transcribe, transcribe
from app.services.tts import _gnani_speak, _sarvam_speak, speak

pytestmark = pytest.mark.live


def _key_present(name: str) -> bool:
    return bool(os.environ.get(name, "").strip())


def _require_key(name: str) -> None:
    if not _key_present(name):
        pytest.skip(f"live test skipped: {name} is missing (set it in backend/.env)")


def _budget(provider: str) -> None:
    settings = get_settings()
    limits = {
        "open_meteo": settings.live_budget_open_meteo,
        "sarvam": settings.live_budget_sarvam,
        "gnani": settings.live_budget_gnani,
        "sarvam_translate": settings.live_budget_sarvam_translate,
        "gemini": settings.live_test_budget,
    }
    limit = limits.get(provider, settings.live_test_budget)
    counter = f"_CROP_ADVISOR_LIVE_{provider.upper()}_CALLS"
    used = int(os.environ.get(counter, "0"))
    if used >= limit:
        pytest.skip(f"live test skipped: {provider} budget exhausted ({limit} calls)")
    os.environ[counter] = str(used + 1)


def _unexpected_fallback(*args):
    raise RuntimeError("Unexpected provider call")


def _wav_seconds(audio: bytes) -> float:
    with wave.open(io.BytesIO(audio)) as stream:
        return stream.getnframes() / stream.getframerate()


def test_sarvam_bulbul_real_audio_and_cache(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("VOICE_CACHE_DIR", str(tmp_path))
    get_settings.cache_clear()
    _require_key("SARVAM_API_KEY")
    languages = ["en-IN", "hi-IN", "kn-IN", "ml-IN", "mr-IN", "bn-IN", "ta-IN", "te-IN"]
    prompts = [
        "Choose your soil",
        "Choose your season",
        "Choose your rainfall",
        "Choose your water",
    ]
    for language in languages:
        for prompt in prompts:
            _budget("sarvam")
            unique = f"{prompt}. live verification {time.time_ns()}"
            first = speak(unique, language, gnani_call=_unexpected_fallback)
            assert hasattr(first, "audio") and first.audio
            assert first.provider == "sarvam"
            assert _wav_seconds(first.audio) > 0
            second = speak(
                unique,
                language,
                sarvam_call=_unexpected_fallback,
                gnani_call=_unexpected_fallback,
            )
            assert hasattr(second, "audio") and second.audio
            assert second.provider == "cache"


@pytest.mark.parametrize(
    "language", ["kn-IN", "hi-IN", "ta-IN", "te-IN", "ml-IN", "mr-IN", "bn-IN"]
)
def test_sarvam_saaras_roundtrip_and_matcher(language: str) -> None:
    _require_key("SARVAM_API_KEY")
    _budget("sarvam")
    # Use a farmer answer, not a language ID and a spoken nanosecond timestamp.
    # Those artificial suffixes caused unstable recognition and could exceed 15s.
    phrase = {
        "kn-IN": "ಕಪ್ಪು ಮಣ್ಣು",
        "hi-IN": "काली मिट्टी",
        "ta-IN": "கருப்பு மண்",
        "te-IN": "నల్ల మట్టి",
    }.get(language, "Black soil")
    audio = _sarvam_speak(phrase, language, "shubh_enhi_ads")
    assert audio and 0 < _wav_seconds(audio) <= 15
    _budget("sarvam")
    transcript = _sarvam_transcribe(audio, language, "sarvam-live.wav", "audio/wav")
    assert transcript.strip()
    matched = match_transcript(transcript, language, "soil")
    assert matched == {"field": "soil", "value": "black"}


@pytest.mark.parametrize(
    "language",
    ["bn-IN", "en-IN", "gu-IN", "hi-IN", "kn-IN", "ml-IN", "mr-IN", "pa-IN", "ta-IN", "te-IN"],
)
def test_gnani_real_roundtrip(language: str) -> None:
    _require_key("GNANI_API_KEY")
    _budget("gnani")
    audio = _gnani_speak(f"Black soil live {language} {time.time_ns()}", language, "shubh_enhi_ads")
    assert audio
    _budget("gnani")
    transcript = _gnani_transcribe(audio, language, "gnani-live.wav", "audio/wav")
    assert transcript.strip()


def test_mocked_sarvam_failure_routes_to_mocked_gnani() -> None:
    # Plumbing only: no key gate, budget reservation, or real-provider claim.
    result = transcribe(
        b"not-used",
        "en-IN",
        sarvam_call=_unexpected_fallback,
        gnani_call=lambda *_: "black soil",
    )
    assert getattr(result, "provider", None) == "gnani"
    assert result.transcript == "black soil"


def test_both_voice_providers_return_documented_fallback() -> None:
    result = transcribe(
        b"not-used",
        "en-IN",
        sarvam_call=lambda *_: (_ for _ in ()).throw(RuntimeError("forced Sarvam failure")),
        gnani_call=lambda *_: (_ for _ in ()).throw(RuntimeError("forced Gnani failure")),
    )
    assert result == {"fallback": "tiles"}


def test_sarvam_translate_real_strings_and_placeholders() -> None:
    _require_key("SARVAM_API_KEY")
    from sarvamai import SarvamAI

    source = json.loads(
        (Path(__file__).parents[2] / "frontend" / "src" / "i18n" / "en.json").read_text(
            encoding="utf-8"
        )
    )
    strings: list[str] = []

    def collect(value: object) -> None:
        if isinstance(value, str) and value:
            strings.append(value)
        elif isinstance(value, list):
            for item in value:
                collect(item)
        elif isinstance(value, dict):
            for key, item in value.items():
                if key != "_meta":
                    collect(item)

    collect(source)
    client = SarvamAI(api_subscription_key=os.environ["SARVAM_API_KEY"])
    for target in ["hi-IN", "kn-IN", "ta-IN", "te-IN", "bn-IN"]:
        for text in strings[:20]:
            placeholders = re.findall(r"\{[^{}]+\}", text)
            _budget("sarvam_translate")
            result = client.text.translate(
                input=text,
                source_language_code="en-IN",
                target_language_code=target,
                model="sarvam-translate:v1",
                request_options={"timeout_in_seconds": 10, "max_retries": 0},
            )
            translated = result.translated_text or ""
            assert translated and all(placeholder in translated for placeholder in placeholders)


@pytest.mark.parametrize("season", list(Season))
def test_open_meteo_real_outlook(season: Season) -> None:
    points = [
        (12.9716, 77.5946),
        (12.2958, 76.6394),
        (15.8497, 74.4977),
        (17.3297, 76.8343),
        (12.9141, 74.8560),
        (13.9299, 75.5681),
        (13.0033, 76.1004),
        (16.2120, 77.3439),
    ]

    def fetch(lat, lon):
        _budget("open_meteo")
        return _fetch_archive(lat, lon)

    for lat, lon in points:
        result = get_outlook(lat, lon, season, fetcher=fetch)
        assert result is not None, f"No archive outlook for {lat}, {lon}, {season.value}"
        assert result["years"] == 7
        mm = result["mm"]
        assert 0 <= mm < float("inf")
        assert result["band"] == ("low" if mm < 400 else "medium" if mm <= 800 else "high")

        def unexpected_fetch(*args):
            pytest.fail("Repeated coordinates triggered another archive request")

        assert get_outlook(lat, lon, season, fetcher=unexpected_fetch) == result
