# Live API verification report

Status: partially unblocked; provider execution coverage is still incomplete.

## Key safety

The redacted environment check found populated `SARVAM_API_KEY`, `GNANI_API_KEY`, and `GEMINI_API_KEY` in the ignored root `.env`. No key values were printed, logged, or committed. The live command explicitly loaded those values into its process without displaying them.

## Test gate

`backend/tests/test_live_providers.py` is marked `live`. It skips with a clear message when a key is missing, enforces `LIVE_TEST_BUDGET` per provider, and skips the Vision test when `backend/tests/fixtures/soil_card.jpg` is absent.

## Results from the current run

- Live key gates: PASS — 2 passed.
- Soil-card fixture gate: SKIPPED — `backend/tests/fixtures/soil_card.jpg` is missing.
- Sarvam Bulbul/Saaras: NOT RUN — provider execution tests still need to be added.
- Sarvam Translate: NOT RUN — provider execution tests still need to be added.
- Sarvam Vision: NOT RUN — fixture is missing.
- Gnani STT/TTS: NOT RUN — provider execution tests still need to be added.
- Gemini fallback: NOT RUN — provider execution tests still need to be added.
- Open-Meteo: not yet exercised in the live suite.
- Full real-backend Playwright/load verification: not run while provider inputs are blocked.

Estimated credits spent: 0.
