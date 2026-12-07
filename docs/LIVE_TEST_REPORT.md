# Live API verification report

Status: partially verified; provider execution coverage remains incomplete.

Current evidence is [TEST_RESULTS.md](TEST_RESULTS.md). Historical counts below
must not be cited as the latest result. Translation and forecast requests now ran;
focused short-answer Hindi/Tamil/Marathi round-trips passed. The complete live
run still recorded failures, including actual Vision/Gemini extraction failures.
Positive extraction still needs a completed card and reviewed expected values.

## Key safety

The redacted environment check found populated `SARVAM_API_KEY`, `GNANI_API_KEY`, and `GEMINI_API_KEY` in the ignored root `.env`. No key values were printed, logged, or committed. The live command explicitly loaded those values into its process without displaying them.

## Test gate

`backend/tests/test_live_providers.py` is marked `live`. It skips with a clear message when a key is missing, enforces `LIVE_TEST_BUDGET` per provider, and skips the Vision test when `backend/tests/fixtures/soil_card.jpg` is absent.

## Results from the current run

- Live key gates: PASS — 2 passed.
- Soil-card fixture gate: SKIPPED — `backend/tests/fixtures/soil_card.jpg` is missing.
- Sarvam Bulbul: PASS in the broad run for the configured Sarvam TTS languages tested; audio was non-empty, WAV duration was positive, and the second call returned the disk cache. The broad run later failed only in matcher assertions.
- Sarvam Saaras + matcher: PASS after alias fix — 7 languages (`kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`) passed in 36.09s.
- Sarvam Translate: PASS — 100 real translations across 20 UI strings and 5 languages; all outputs were non-empty and placeholder checks passed in 66.76s. The full translation script also completed after fixing its `languages.json` catalog bug; reviewed files were not overwritten.
- Sarvam Vision: NOT RUN — fixture is missing.
- Gnani STT/TTS: PASS — 10 language round-trips plus Sarvam-failure fallback and both-fail fallback; 11 tests passed in 141.77s.
- Gemini fallback: NOT RUN — provider execution tests still need to be added.
- Open-Meteo: PASS — 3 seasonal tests covered 8 Karnataka points each in 48.80s; all returned valid rainfall bands or null.
- Real HTTP/API contract: PASS — local Uvicorn server returned health, crops, recommendation, validation 422, feedback, and aggregate stats successfully.
- Load test: PASS — 50 concurrent `/recommend` calls, p50 607.98 ms, p95 647.46 ms, 0 errors.
- Full real-backend Playwright/load verification: not run while provider inputs are blocked.

Estimated credits spent: non-zero for Sarvam speech and Open-Meteo calls; exact credits are not exposed by the tested APIs and were not estimated from undocumented pricing.

## Bug fixed

Sarvam Saaras returned script-specific transliterations such as Kannada/Tamil/Telugu/Malayalam/Devanagari/Bengali variants of “soil”; the matcher did not recognize them. Deterministic aliases were added and all seven live matcher cases passed.

Gnani Timbre v3 rejected the old Sarvam voice identifier with HTTP 400. The adapter now maps that legacy default to the documented Gnani v3 `Shivani` voice. Ten Gnani language round-trips plus fallback checks passed in 141.77s.

The translation script incorrectly treated `languages.json` (an array catalog) as a locale object. It now skips the catalog and safely handles reviewed locale metadata.
