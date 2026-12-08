from pathlib import Path

from app.services.matcher import match_transcript
from app.services.stt import STTResult, transcribe
from app.services.tts import TTSResult, speak


def test_stt_fallback_order():
    calls = []

    def sarvam(*args):
        calls.append("sarvam")
        raise TimeoutError

    def gnani(*args):
        calls.append("gnani")
        return "ಕಪ್ಪು ಮಣ್ಣು"

    result = transcribe(b"audio", "kn-IN", sarvam_call=sarvam, gnani_call=gnani)
    assert isinstance(result, STTResult)
    assert result.provider == "gnani"
    assert calls == ["sarvam", "gnani"]


def test_stt_both_fail_returns_tiles():
    result = transcribe(
        b"audio", "en-IN", sarvam_call=lambda *args: 1 / 0, gnani_call=lambda *args: 1 / 0
    )
    assert result == {"fallback": "tiles"}


def test_tts_cache_hit(tmp_path, monkeypatch):
    monkeypatch.setenv("VOICE_CACHE_DIR", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()
    first = speak(
        "Continue", "en-IN", sarvam_call=lambda *args: b"wav", gnani_call=lambda *args: b"gnani"
    )
    second = speak(
        "Continue",
        "en-IN",
        sarvam_call=lambda *args: (_ for _ in ()).throw(AssertionError()),
        gnani_call=lambda *args: b"gnani",
    )
    assert isinstance(first, TTSResult)
    assert second.provider == "cache"


def test_matcher_kn_hi_ta_te():
    cases = [
        ("ಕಪ್ಪು ಮಣ್ಣು", "kn-IN", "black"),
        ("kali mitti", "hi-IN", "black"),
        ("கரிசல் மண்", "ta-IN", "black"),
        ("బోర్‌వెల్", "te-IN", "borewell"),
    ]
    cases.append(("నల్ల మట్టి", "te-IN", "black"))
    for transcript, lang, value in cases:
        assert match_transcript(transcript, lang)["value"] == value


def test_matcher_expected_field_restricts_result():
    assert match_transcript("black soil and kharif", "en-IN", "season") == {
        "field": "season",
        "value": "kharif",
    }


def test_voice_cache_is_not_audio_tracked():
    assert not list((Path(__file__).parents[1] / ".cache").glob("*.wav"))
