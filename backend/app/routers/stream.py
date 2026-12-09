import asyncio
import base64
import json
import os
from collections import deque
from time import monotonic

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

from app.config import get_settings
from app.services.matcher import match_transcript

router = APIRouter(prefix="/voice")

_starts: deque[tuple[float, str]] = deque()


@router.websocket("/stream")
async def stream_voice(socket: WebSocket, lang: str, field: str):
    settings = get_settings()
    key = os.getenv("SARVAM_API_KEY")
    allowed = {origin.strip() for origin in settings.frontend_origin.split(",")}
    if socket.url.hostname in {"localhost", "127.0.0.1"}:
        allowed.update(
            f"http://{host}:{port}" for host in ("localhost", "127.0.0.1") for port in (4173, 5173)
        )
    now = monotonic()
    ip = socket.client.host if socket.client else ""
    while _starts and _starts[0][0] < now - 60:
        _starts.popleft()
    if (
        not settings.feature_realtime_voice
        or not key
        or socket.headers.get("origin") not in allowed
        or lang not in {"en-IN", "hi-IN", "kn-IN", "ta-IN", "te-IN"}
        or field not in {"soil", "water", "season", "rain"}
        or len(_starts) >= 120
        or sum(host == ip for _, host in _starts) >= 12
    ):
        await socket.close(code=1008)
        return
    _starts.append((now, ip))
    await socket.accept()
    url = (
        "wss://api.sarvam.ai/speech-to-text-realtime/ws"
        f"?model=saaras:v4&language_code={lang}&stream_type=fast"
        "&endpointing=manual&encoding=linear16&sample_rate=16000"
    )
    try:
        async with (
            asyncio.timeout(19),
            connect(
                url,
                additional_headers={"api-subscription-key": key},
                open_timeout=3,
                close_timeout=1,
            ) as upstream,
        ):

            async def send_audio():
                await upstream.send(json.dumps({"event": "speech_start"}))
                total = 0
                while True:
                    chunk = await socket.receive_bytes()
                    if not chunk:
                        await upstream.send(json.dumps({"event": "speech_end"}))
                        return
                    total += len(chunk)
                    if total > 480000 or len(chunk) > 16000 or len(chunk) % 2:
                        raise ValueError("Invalid PCM frame")
                    await upstream.send(
                        json.dumps(
                            {
                                "event": "audio_input",
                                "audio": base64.b64encode(chunk).decode("ascii"),
                            }
                        )
                    )

            async def receive_text():
                async for raw in upstream:
                    msg = json.loads(raw)
                    event = msg.get("event")
                    if event == "error":
                        return
                    if event in {"transcript.partial", "transcript.final"}:
                        text = msg.get("text", "")
                        final = event == "transcript.final"
                        await socket.send_json(
                            {
                                "transcript": text,
                                "final": final,
                                "matched": match_transcript(text, lang, field) if final else None,
                            }
                        )
                        if final:
                            return

            sender = asyncio.create_task(send_audio())
            try:
                receiver = asyncio.create_task(receive_text())
                done, _ = await asyncio.wait(
                    [sender, receiver], return_when=asyncio.FIRST_COMPLETED
                )
                for task in done:
                    task.result()
                if receiver not in done:
                    await receiver
            finally:
                sender.cancel()
                receiver.cancel()
                await asyncio.gather(sender, receiver, return_exceptions=True)
    except (
        WebSocketDisconnect,
        WebSocketException,
        OSError,
        TimeoutError,
        ValueError,
        RuntimeError,
    ):
        pass
    finally:
        try:
            await socket.close()
        except (RuntimeError, WebSocketDisconnect):
            pass
