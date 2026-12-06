# Live API verification report

Status: blocked pending required local inputs.

## Key safety

The redacted environment check found no populated `SARVAM_API_KEY`, `GNANI_API_KEY`, or `GEMINI_API_KEY` in `backend/.env`. No key values were printed, logged, or committed. Populated entries were detected only in the ignored root `.env`; they were not used because the requested live-test source is `backend/.env`.

## Test gate

`backend/tests/test_live_providers.py` is marked `live`. It skips with a clear message when a key is missing, enforces `LIVE_TEST_BUDGET` per provider, and skips the Vision test when `backend/tests/fixtures/soil_card.jpg` is absent.

## Results

- Sarvam Bulbul/Saaras: BLOCKED — `SARVAM_API_KEY` missing from `backend/.env`.
- Sarvam Translate: BLOCKED — `SARVAM_API_KEY` missing from `backend/.env`.
- Sarvam Vision: BLOCKED — key and fixture unavailable.
- Gnani STT/TTS: BLOCKED — `GNANI_API_KEY` missing from `backend/.env`.
- Gemini fallback: BLOCKED — `GEMINI_API_KEY` missing from `backend/.env`.
- Open-Meteo: not yet exercised in the live suite.
- Full real-backend Playwright/load verification: not run while provider inputs are blocked.

Estimated credits spent: 0.
