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
- Phase 7 verification blockers: Ruff and pip-audit are not installed in the active Python environment; pnpm audit has no lockfile and registry DNS failed; Lighthouse was not available; Playwright attempted 48 tests but failed before usable page assertions completed. No 90+ Lighthouse or green mobile claim is made.
