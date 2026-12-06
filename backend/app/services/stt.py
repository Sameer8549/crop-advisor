from __future__ import annotations

import os
from collections.abc import Callable
from dataclasses import dataclass

import httpx

SARVAM_URL = "https://api.sarvam.ai/speech-to-text"
GNANI_URL = "https://api.vachana.ai/stt/v3"
SARVAM_LANGUAGES = {
    "as-IN",
    "bn-IN",
    "brx-IN",
    "doi-IN",
    "en-IN",
    "gu-IN",
    "hi-IN",
    "kn-IN",
    "ks-IN",
    "kok-IN",
    "mai-IN",
    "ml-IN",
    "mni-IN",
    "mr-IN",
    "ne-IN",
    "od-IN",
    "pa-IN",
    "sa-IN",
    "sat-IN",
    "sd-IN",
    "ta-IN",
    "te-IN",
    "ur-IN",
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
class STTResult:
    transcript: str
    provider: str


def _sarvam_transcribe(audio: bytes, lang: str, filename: str, content_type: str) -> str:
    if lang not in SARVAM_LANGUAGES:
        raise ValueError("unsupported Sarvam language")
    response = httpx.post(
        SARVAM_URL,
        headers={"api-subscription-key": os.environ["SARVAM_API_KEY"]},
        files={"file": (filename, audio, content_type)},
        data={"model": "saaras:v4", "language_code": lang, "mode": "transcribe"},
        timeout=10.0,
    )
    response.raise_for_status()
    return response.json()["transcript"]


def _gnani_transcribe(audio: bytes, lang: str, filename: str, content_type: str) -> str:
    language_code = lang if lang in GNANI_LANGUAGES else "indic-auto"
    response = httpx.post(
        GNANI_URL,
        headers={"X-API-Key-ID": os.environ["GNANI_API_KEY"]},
        files={"audio_file": (filename, audio, content_type)},
        data={"model": "prisma-v3.0", "language_code": language_code},
        timeout=10.0,
    )
    response.raise_for_status()
    return response.json()["transcript"]


def transcribe(
    audio: bytes,
    lang: str,
    filename: str = "audio.wav",
    content_type: str = "audio/wav",
    sarvam_call: Callable = _sarvam_transcribe,
    gnani_call: Callable = _gnani_transcribe,
) -> STTResult | dict:
    try:
        return STTResult(sarvam_call(audio, lang, filename, content_type), "sarvam")
    except Exception:
        try:
            return STTResult(gnani_call(audio, lang, filename, content_type), "gnani")
        except Exception:
            return {"fallback": "tiles"}
