import ipaddress
import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import (
    crops,
    fields,
    forecast,
    health,
    phase5,
    stream,
    voice,
)

settings = get_settings()
app = FastAPI(title="Crop Advisor API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
rate_log: dict[str, deque[float]] = defaultdict(deque)


def client_address(request: Request) -> str:
    peer = request.client.host if request.client else "unknown"
    if settings.trusted_proxy_count == 0:
        return peer
    chain = [
        part.strip()
        for part in request.headers.get("x-forwarded-for", "").split(",")
        if part.strip()
    ]
    try:
        for address in chain:
            ipaddress.ip_address(address)
    except ValueError:
        return peer
    if len(chain) < settings.trusted_proxy_count:
        return peer
    return chain[-settings.trusted_proxy_count]


@app.middleware("http")
async def request_guard(request: Request, call_next):
    try:
        content_length = int(request.headers.get("content-length", "0"))
        if content_length < 0:
            raise ValueError
    except ValueError:
        return JSONResponse({"detail": "Invalid Content-Length."}, status_code=400)
    maximum = settings.request_max_bytes
    if request.url.path == "/voice/transcribe":
        maximum = 2 * 1024 * 1024 + 64_000
    elif request.url.path == "/soil-card/parse":
        maximum = 10 * 1024 * 1024 + 64_000
    if content_length > maximum:
        return JSONResponse({"detail": "Request body is too large."}, status_code=413)
    now = time.monotonic()
    key = client_address(request)
    entries = rate_log[key]
    while entries and entries[0] <= now - settings.rate_limit_window_seconds:
        entries.popleft()
    if len(entries) >= settings.rate_limit_requests:
        return JSONResponse({"detail": "Too many requests. Try again shortly."}, status_code=429)
    entries.append(now)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    # Enable HSTS at the TLS-terminating host during deployment, not on local HTTP.
    return response


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    errors = [
        {"field": ".".join(str(item) for item in error["loc"]), "message": error["msg"]}
        for error in exc.errors()
    ]
    return JSONResponse(
        {"detail": "Please check the submitted field values.", "errors": errors}, status_code=422
    )


app.include_router(health.router)
app.include_router(crops.router)
app.include_router(voice.router)
app.include_router(stream.router)
app.include_router(phase5.router)
app.include_router(fields.router)
app.include_router(forecast.router)
