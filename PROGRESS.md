# Crop Advisor progress

- [x] Phase 0 — Setup: repository rules, environment template, README, frontend extraction, and placeholder service directories.
- [x] Phase 1 — Backend core: FastAPI API, deterministic crop rules, data contract, validation, limits, and tests.
- [x] Phase 2 — ML: real-data Random Forest sanity check, coverage/report artifacts, compact model export, and capped backend integration.
- [x] Phase 3 — Languages: provider-backed language catalog, reviewed English/Kannada/Hindi i18n sources, frontend fallback, unreviewed warning, and language tests.
- [x] Phase 4 — Voice: Sarvam/Gnani STT/TTS fallback services, disk cache, deterministic multilingual matcher, audio limits, routes, and mocked tests.
- [x] Phase 5 — Outlook / Soil card / Feedback: Open-Meteo seasonal outlook with 24-hour cache, Sarvam Vision soil-card parsing with optional Gemini fallback, SQLite feedback aggregation, routes, and mocked tests.
- [x] Phase 6 — Frontend wiring: API client and Vite proxy, enum mapping, live recommendation loading with offline rules, PWA shell, location outlook, voice/STT, soil-card parsing, saved results, and feedback submission.
- [x] Phase 7 — Hardening and deploy prep: regression checks, readiness endpoint, security headers, bundle budget, deploy files, and project reports completed; external audits/Lighthouse/Playwright remain blocked as documented.

## Blockers

- None recorded for Phase 0.
- Phase 1 agronomy data is conservative placeholder data and remains marked `TODO-VERIFY` pending source review.
- Phase 2 uses the downloaded `ml/data/Crop_recommendation.csv`; only cotton, maize, rice, and tur are covered. The remaining requested crops are uncovered by this dataset.
- Phase 3 translation execution is pending: `SARVAM_API_KEY` was not set, so `scripts/translate_i18n.py` was left ready but not run. Unreviewed languages fall back to English until machine translation is generated and reviewed.
- Phase 4 live smoke test passed with local environment keys: Sarvam Bulbul TTS returned audio and Sarvam Saaras STT returned a transcript for the fixed phrase `Continue`. Credentials remain in ignored `.env`; no key values were logged.
- Phase 5 provider tests are mocked by design; live Open-Meteo, Sarvam Vision, and Gemini smoke tests were not run. Soil-card failures safely return the manual-entry fallback.
- Phase 6 frontend provider calls are integration paths and were not live-smoked; Vitest uses the backend golden cases and all network calls remain runtime-only.
- Phase 7 mobile QA is in progress. Playwright Chromium/WebKit/Firefox are installed and the first Chromium matrix found/fixed language-tile contrast issues. The local runner still reports Google-hosted font faces as `document.fonts.status === "loading"`; this must be resolved before declaring the full matrix green.
- Live API verification is partially verified: real Sarvam speech/translation, Gnani speech/fallback, Open-Meteo, HTTP contracts, and 50-call recommendation load now pass. Vision/Gemini and real-backend Playwright coverage remain incomplete; the soil-card fixture is absent.
- Feature extensions: feature flags, deterministic `excluded[]` blocking reasons, and the feature inventory are now in place. Realtime STT, forecast sowing days, offline sync, season memory, and optional mandi/district integrations remain gated follow-up work with offline/manual fallbacks.
- Phase 7 verification blockers: Ruff now passes after installing `backend/requirements-dev.txt`; pip-audit was installed but its advisory lookup did not complete; `frontend/pnpm-lock.yaml` exists but registry DNS returned `ENOTFOUND` during reinstall; Lighthouse was not available; Playwright attempted 48 tests but failed before assertions because dependencies/browser binaries were unavailable. No 90+ Lighthouse or green mobile claim is made.

## Verification status

- IN PROGRESS — Interrupted changes integrated: offline queue types and reconnect race fixed, anonymous field metadata sync and forecast route registered, queue clearing wired to Clear my data. Frontend TypeScript/unit/build checks and deterministic Python 3.11 tests ran successfully; authoritative regenerated results are being collected in `docs/TEST_RESULTS.md`.
- IN PROGRESS — Actual real-backend Chromium recommendation/save/reload flow ran successfully. Full mobile matrix, remaining provider/UI flows, Lighthouse thresholds and flagged-feature browser acceptance remain open. Public NCERT image is blank; positive nutrient extraction still requires a completed card with reviewed expected values.

- IN PROGRESS — Real API integration fixes: preview now proxies to the collector-owned backend; speech requests now match the backend form contract and reject fallback JSON as audio. Request-size limits allow the documented voice/soil uploads. Trusted proxy count is explicit and covered by client-IP regression tests. Full collector evidence is pending integration of the parallel feature, matrix, and provider work.

- IN PROGRESS — Collector now separates deterministic/live tests, preserves failures when skips occur, redacts credentials, and gives provider/browser suites longer execution limits. Collector regression tests passed. Lighthouse dependency installed. Full collector was interrupted during live-provider execution; no final report was regenerated and no new provider/Lighthouse/mobile completion is claimed. Remaining requirements are tracked in `docs/PHASE8_GATE.md`.

- IN PROGRESS — Current Chromium run executed the existing suite: question-help target size and question-label contrast were fixed; tablet browser teardown still times out. This suite is not the requested full screen/device/language/text/contrast matrix. Backend multipart dependency upgraded to 0.0.31 after advisory findings; direct pinned-package audit and deterministic backend regression passed. Collector regeneration and remaining Phase 8 work are still required.

- IN PROGRESS — Fonts are now bundled from Fontsource dependencies. Chromium language/home assertions passed after the accessible language-button name fix. The next failure was a stale `Find a crop` locator (actual button `Find my crop`); locator corrected, rerun pending. Full mobile gate remains open.

- IN PROGRESS — Relocated checkout is `C:\Projects\crop-advisor`; ignored backend credentials and public NCERT sample fixture are present. Frontend frozen install and three-browser installation succeeded with approval. TypeScript, Vitest, production build and npm audit executed successfully. Chromium now reaches assertions: home toolbar targets were 44px and have been raised to 48px; subsequent run stopped earlier on fonts remaining in loading state. Full mobile verification remains open. Python 3.11 is unavailable (only 3.12 installed). These observations are not a replacement for regeneration of `docs/TEST_RESULTS.md`.

- DONE — Backend pytest and Ruff check/format; exact counts are in `docs/TEST_RESULTS.md`.
- DONE — Frontend lockfile exists and is tracked.
- BLOCKED — pip-audit advisory lookup; it was installed, but the service query did not complete.
- BLOCKED — pnpm audit and frontend reruns; npm registry returned `ENOTFOUND` while restoring `node_modules`.
- BLOCKED — Playwright browser matrix; package install and browser binaries are unavailable, with the exact root cause in `docs/RUN_ON_LAPTOP.md`.
- BLOCKED — Lighthouse; package/browser/network tooling is unavailable.
- NOT STARTED — Vulnerability upgrades based on audit output, because no audit report was obtained.
- IN PROGRESS — Phase 8A verification script correction, model/runtime alignment, and complete environment-owned verification. Current authoritative result is `docs/TEST_RESULTS.md`; overall status remains NOT READY while any required check is PARTIAL, FAIL, or BLOCKED.
