import wave
from io import BytesIO

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import JSONResponse, Response

from app.services.matcher import match_transcript
from app.services.stt import STTResult, transcribe
from app.services.tts import TTSResult, speak

router = APIRouter(prefix="/voice")
MAX_AUDIO_BYTES = 2 * 1024 * 1024
MAX_AUDIO_SECONDS = 15


def _validate_audio(audio: bytes, content_type: str) -> None:
    if len(audio) > MAX_AUDIO_BYTES:
        raise ValueError("Audio must be 2 MB or smaller.")
    if content_type == "audio/wav":
        try:
            with wave.open(BytesIO(audio)) as wav:
                if wav.getnframes() / wav.getframerate() > MAX_AUDIO_SECONDS:
                    raise ValueError("Audio must be 15 seconds or shorter.")
        except wave.Error as exc:
            raise ValueError("Audio is not a valid WAV file.") from exc


@router.post("/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),  # noqa: B008
    lang: str = Form("en-IN"),  # noqa: B008
    expected_field: str | None = Form(None),  # noqa: B008
):
    content = await audio.read(MAX_AUDIO_BYTES + 1)
    try:
        _validate_audio(content, audio.content_type or "application/octet-stream")
    except ValueError as exc:
        return JSONResponse({"detail": str(exc)}, status_code=413)
    result = transcribe(content, lang, audio.filename or "audio", audio.content_type or "audio/wav")
    if isinstance(result, dict):
        return result
    assert isinstance(result, STTResult)
    return {
        "transcript": result.transcript,
        "matched": match_transcript(result.transcript, lang, expected_field),
        "provider": result.provider,
    }


@router.post("/speak")
def speak_text(text: str = Form(...), lang: str = Form("en-IN")):
    result = speak(text, lang)
    if isinstance(result, dict):
        return result
    assert isinstance(result, TTSResult)
    return Response(
        content=result.audio,
        media_type=result.content_type,
        headers={"X-Voice-Provider": result.provider},
    )
