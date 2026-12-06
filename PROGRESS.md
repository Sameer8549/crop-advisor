# Crop Advisor progress

- [x] Phase 0 — Setup: repository rules, environment template, README, frontend extraction, and placeholder service directories.
- [x] Phase 1 — Backend core: FastAPI API, deterministic crop rules, data contract, validation, limits, and tests.
- [x] Phase 2 — ML: real-data Random Forest sanity check, coverage/report artifacts, compact model export, and capped backend integration.
- [x] Phase 3 — Languages: provider-backed language catalog, reviewed English/Kannada/Hindi i18n sources, frontend fallback, unreviewed warning, and language tests.
- [x] Phase 4 — Voice: Sarvam/Gnani STT/TTS fallback services, disk cache, deterministic multilingual matcher, audio limits, routes, and mocked tests.
- [ ] Phase 5 — Outlook / Soil card / Feedback
- [ ] Phase 6 — Frontend wiring
- [ ] Phase 7 — Hardening and deploy prep

## Blockers

- None recorded for Phase 0.
- Phase 1 agronomy data is conservative placeholder data and remains marked `TODO-VERIFY` pending source review.
- Phase 2 uses the downloaded `ml/data/Crop_recommendation.csv`; only cotton, maize, rice, and tur are covered. The remaining requested crops are uncovered by this dataset.
- Phase 3 translation execution is pending: `SARVAM_API_KEY` was not set, so `scripts/translate_i18n.py` was left ready but not run. Unreviewed languages fall back to English until machine translation is generated and reviewed.
- Phase 4 live provider smoke tests are pending because `SARVAM_API_KEY` and `GNANI_API_KEY` are not set in the local environment. Mocked fallback/cache/matcher tests pass.
