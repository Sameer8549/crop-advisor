from __future__ import annotations

import base64
import json
import os
import time
from typing import Any

import httpx

from app.schemas import SoilCardParseResult

SARVAM_EXTRACT_URL = "https://api.sarvam.ai/doc-ai/v1/job/extract"
SARVAM_STATUS_URL = "https://api.sarvam.ai/doc-ai/v1/job/{job_id}"
SARVAM_RESULTS_URL = "https://api.sarvam.ai/doc-ai/v1/job/{job_id}/results"


SOIL_SCHEMA = {
    "type": "object",
    "properties": {
        "n": {"type": "number", "description": "Nitrogen value on the Soil Health Card"},
        "p": {"type": "number", "description": "Phosphorus value on the Soil Health Card"},
        "k": {"type": "number", "description": "Potassium value on the Soil Health Card"},
        "ph": {"type": "number", "description": "Soil pH value on the Soil Health Card"},
    },
}


def _validate_values(values: dict[str, Any]) -> dict[str, Any]:
    clean = {field: values.get(field) for field in ("n", "p", "k", "ph")}
    for field in ("n", "p", "k"):
        if clean[field] is not None and (
            not isinstance(clean[field], (int, float)) or clean[field] < 0
        ):
            clean[field] = None
    if clean["ph"] is not None and (
        not isinstance(clean["ph"], (int, float)) or not 3 <= clean["ph"] <= 10
    ):
        clean["ph"] = None
    return clean


def _strict_result(
    values: dict[str, Any], annotations: dict[str, Any] | None = None
) -> dict[str, Any]:
    clean = _validate_values(values)
    scores = []
    uncertain = []
    for field in ("n", "p", "k", "ph"):
        score = float((annotations or {}).get(field, {}).get("confidence", 0.0))
        scores.append(score)
        if clean[field] is None or score < 0.8:
            uncertain.append(field)
    return SoilCardParseResult(
        **clean,
        confidence={"overall": round(min(scores) if scores else 0.0, 3), "uncertain": uncertain},
    ).model_dump()


def _sarvam_extract(image: bytes, filename: str, content_type: str) -> dict[str, Any]:
    headers = {"api-subscription-key": os.environ["SARVAM_API_KEY"]}
    files = {"file": (filename, image, content_type)}
    data = {
        "schema": json.dumps(SOIL_SCHEMA),
        "language": "en-IN",
        "output_format": "json",
        "mode": "basic",
    }
    with httpx.Client(timeout=20.0) as client:
        created = client.post(SARVAM_EXTRACT_URL, headers=headers, files=files, data=data)
        created.raise_for_status()
        job_id = created.json()["job_id"]
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            status = client.get(SARVAM_STATUS_URL.format(job_id=job_id), headers=headers)
            status.raise_for_status()
            status_body = status.json()
            if status_body.get("status") in {
                "completed",
                "partially_completed",
                "failed",
                "rejected",
            }:
                if status_body["status"] not in {"completed", "partially_completed"}:
                    raise RuntimeError("Sarvam soil-card job failed")
                result = client.get(SARVAM_RESULTS_URL.format(job_id=job_id), headers=headers)
                result.raise_for_status()
                body = result.json()
                return _strict_result(body.get("result", {}), body.get("annotations"))
            time.sleep(1)
    raise TimeoutError("Sarvam soil-card extraction timed out")


def _gemini_extract(image: bytes, content_type: str) -> dict[str, Any]:
    key = os.environ["GEMINI_API_KEY"]
    response = httpx.post(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
        params={"key": key},
        json={
            "contents": [
                {
                    "parts": [
                        {
                            "text": (
                                "Extract N, P, K, and pH from this Soil Health Card. "
                                "Return only JSON with n, p, k, ph."
                            )
                        },
                        {
                            "inline_data": {
                                "mime_type": content_type,
                                "data": base64.b64encode(image).decode("ascii"),
                            }
                        },
                    ]
                }
            ],
            "generationConfig": {"responseMimeType": "application/json"},
        },
        timeout=20.0,
    )
    response.raise_for_status()
    text = response.json()["candidates"][0]["content"]["parts"][0]["text"]
    return _strict_result(json.loads(text))


def parse_soil_card(
    image: bytes,
    filename: str,
    content_type: str,
    sarvam_call=_sarvam_extract,
    gemini_call=_gemini_extract,
) -> dict[str, Any]:
    try:
        return sarvam_call(image, filename, content_type)
    except Exception:
        if os.environ.get("GEMINI_API_KEY"):
            try:
                return gemini_call(image, content_type)
            except Exception:
                pass
        return {"fallback": "manual"}
