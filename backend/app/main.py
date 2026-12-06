import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import crops, health, phase5, voice

settings = get_settings()
app = FastAPI(title="Crop Advisor API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
rate_log: dict[str, deque[float]] = defaultdict(deque)


@app.middleware("http")
async def request_guard(request: Request, call_next):
    content_length = int(request.headers.get("content-length", "0"))
    if content_length > settings.request_max_bytes:
        return JSONResponse({"detail": "Request body is too large."}, status_code=413)
    now = time.monotonic()
    key = request.client.host if request.client else "unknown"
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
app.include_router(phase5.router)
