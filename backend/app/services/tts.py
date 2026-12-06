from __future__ import annotations

import base64
import hashlib
import os
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.config import get_settings

SARVAM_URL = "https://api.sarvam.ai/text-to-speech"
GNANI_URL = "https://api.vachana.ai/api/v1/tts/inference"
SARVAM_LANGUAGES = {
    "bn-IN",
    "en-IN",
    "gu-IN",
    "hi-IN",
    "kn-IN",
    "ml-IN",
    "mr-IN",
    "od-IN",
    "pa-IN",
    "ta-IN",
    "te-IN",
}
GNANI_LANGUAGES = {
    "bn-IN",
    "en-IN",
    "gu-IN",
    "hi-IN",
    "kn-IN",
    "ml-IN",
    "mr-IN",
    "pa-IN",
    "ta-IN",
    "te-IN",
}


@dataclass
class TTSResult:
    audio: bytes
    provider: str
    content_type: str = "audio/wav"


def _cache_path(text: str, lang: str, voice: str, provider: str) -> Path:
    key = hashlib.sha256(f"{text}\0{lang}\0{voice}\0{provider}".encode()).hexdigest()
    path = Path(get_settings().voice_cache_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path / f"{key}.wav"


def _sarvam_speak(text: str, lang: str, voice: str) -> bytes:
    if lang not in SARVAM_LANGUAGES:
        raise ValueError("unsupported Sarvam language")
    response = httpx.post(
        SARVAM_URL,
        headers={"api-subscription-key": os.environ["SARVAM_API_KEY"]},
        json={"text": text, "language_code": lang, "model": "bulbul:v4-flash", "speaker": voice},
        timeout=10.0,
    )
    response.raise_for_status()
    return base64.b64decode(response.json()["audios"][0])


def _gnani_speak(text: str, lang: str, voice: str) -> bytes:
    if lang not in GNANI_LANGUAGES:
        raise ValueError("unsupported Gnani language")
    # Sarvam and Gnani use different voice catalogs. Keep the existing Sarvam
    # default for compatibility, but map it to the documented Timbre v3 voice.
    gnani_voice = "Shivani" if voice == "shubh_enhi_ads" else voice
    response = httpx.post(
        GNANI_URL,
        headers={"X-API-Key-ID": os.environ["GNANI_API_KEY"]},
        json={
            "text": text,
            "voice": gnani_voice,
            "model": "timbre-v3.0",
            "language": lang,
            "audio_config": {"sample_rate": 48000, "container": "wav"},
        },
        timeout=10.0,
    )
    response.raise_for_status()
    return response.content


def speak(
    text: str,
    lang: str,
    voice: str = "shubh_enhi_ads",
    sarvam_call: Callable = _sarvam_speak,
    gnani_call: Callable = _gnani_speak,
) -> TTSResult | dict:
    for provider, call in (("sarvam", sarvam_call), ("gnani", gnani_call)):
        path = _cache_path(text, lang, voice, provider)
        if path.exists():
            return TTSResult(path.read_bytes(), "cache")
        try:
            audio = call(text, lang, voice)
            path.write_bytes(audio)
            return TTSResult(audio, provider)
        except Exception:
            continue
    return {"fallback": "browser"}
