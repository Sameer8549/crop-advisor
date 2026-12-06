# Crop Advisor — project report notes

## Architecture

```mermaid
flowchart LR
  Farmer[Farmer phone] --> PWA[React PWA]
  PWA --> Rules[Offline rules engine]
  PWA --> API[FastAPI backend]
  API --> CropRules[Deterministic crop rules]
  API --> ML[Small RF sanity check]
  API --> Voice[Sarvam/Gnani voice fallback]
  API --> Weather[Open-Meteo outlook]
  API --> Feedback[(SQLite aggregate feedback)]
  API --> Soil[Sarvam Vision / optional Gemini]
```

## Gap-to-feature table

| Requirement | Current state | Verification / gap |
| --- | --- | --- |
| Crop recommendation | Implemented | Backend tests and golden cases pass |
| Offline rules/PWA | Implemented | Vitest/build pass; broad mobile matrix is blocked by browser runner failures |
| Voice REST fallback | Implemented | Sarvam/Gnani live tests passed previously |
| Realtime STT | Flagged, disabled | Not implemented; requires separate websocket UI work |
| What-if ranking | Flagged | Not implemented |
| Offline queue/sync | Flagged | Not implemented |
| Why-not explanations | Backend contract implemented | UI rendering still pending |
| Forecast sowing days | Flagged | Not implemented |
| Season memory/rotation | Flagged | Agronomy rotation requires human verification |
| Mandi prices | Disabled | Requires `DATA_GOV_IN_API_KEY` and terms review |
| Share/KCC | Existing share path; KCC number documented | District lookup remains disabled |

## ML metrics and limitations

The model is an explainable Random Forest sanity check, not an agronomy authority. It uses N, P, K, temperature, humidity, pH, and rainfall. The dataset is clean and high benchmark accuracy would not prove field accuracy. Coverage is incomplete: only cotton, maize, rice, and tur were present among the eight requested crops; ragi, jowar, groundnut, and sugarcane were uncovered. ML adjustments are capped at ±10 and never bypass the season filter.

## Language and voice coverage

| Area | Evidence |
| --- | --- |
| Sarvam STT | Real round-trip matcher checks passed for Kannada, Hindi, Tamil, Telugu, Malayalam, Marathi, and Bengali |
| Gnani STT/TTS | Ten-language round-trip and Sarvam-fallback checks passed |
| Sarvam Translate | 100 real translations across 20 strings and five target languages passed placeholder checks |
| Human review | Machine-translated locales and agronomy wording still require expert review |

## Performance and testing

- Backend deterministic suite: 58 passed, 28 skipped in the latest run.
- Frontend Vitest: 3 passed.
- Frontend build: passed; JS bundle budget is enforced at 350 KiB.
- Earlier live HTTP load result: 50 concurrent recommendations, p50 607.98 ms, p95 647.46 ms, 0 errors.
- Playwright matrix: attempted 48 tests across Chromium, WebKit, and Firefox; the runner reported failures before usable page assertions completed. This is not a green mobile result.
- Lighthouse was not completed in this environment; no 90+ score is claimed.
- Security tooling: repository regex scan found no provider-key patterns in current tracked files or git history, and no image/audio media files were found. `X-Content-Type-Options` and CSP headers are present; HSTS is documented as TLS-host responsibility. `pnpm audit` was blocked by missing lockfile/registry DNS, `pip-audit` was unavailable, and Ruff was unavailable.

## Human verification still required

- Verify every `TODO-VERIFY` agronomy value and rotation suggestion.
- Review machine translations with native speakers/agronomists.
- Test with real farmers, low-end phones, poor connectivity, and local accents.
- Supply a genuine soil-card fixture before claiming Vision/Gemini success.
- Run Lighthouse and real-backend Playwright after the browser environment is repaired.
