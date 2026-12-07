# Crop Advisor — project report notes

## 1. Executive summary

Crop Advisor is an installable React/Vite progressive web app backed by FastAPI. It asks a farmer for soil, season, rainfall, and water-access information, ranks suitable crops with deterministic weighted rules, explains the result, and provides voice, language, weather, soil-card, feedback, and offline capabilities. The project is designed as an HKBK college mini project, but its safety boundary is explicit: unverified agronomy is marked `TODO-VERIFY`, machine learning is only a sanity check, and provider failures fall back to manual or local behavior.

Phase 8 remains IN PROGRESS. Real-backend recommendation/save/reload and actual Lighthouse measurements have now run, but full mobile coverage, remaining provider/UI flows, performance targets, human agronomy review, native-language review and farmer trials remain open. Current executed counts and failures are in [TEST_RESULTS.md](TEST_RESULTS.md); older numbers below are historical and must not be cited as the current verification result.

## 2. Original problem and objectives

The target user is an Indian farmer who may have limited connectivity, prefers a local language, may answer by voice, and needs a recommendation that can be understood rather than a black-box score. The project objectives were:

1. Provide a small, explainable crop recommendation workflow.
2. Support Indian languages and voice fallback paths.
3. Preserve a useful offline experience.
4. Make uncertainty and missing agronomy sources visible.
5. Keep the system small enough for a college project and practical enough to test.
6. Prepare deployment files without deploying automatically.

## 3. Delivery timeline and phases

| Phase | Work delivered | Outcome |
| --- | --- | --- |
| 0 — Setup | Repository rules, environment template, README, frontend extraction, service folders | Complete |
| 1 — Backend core | FastAPI, Pydantic v2, crop schema, enums, weighted rules, validation, rate limits, tests | Complete |
| 2 — ML | Notebook-style training, real dataset, Random Forest sanity model, coverage metadata, capped integration | Complete with dataset coverage limitation |
| 3 — Languages | 22-language catalog, i18n fallback, reviewed English/Kannada/Hindi sources, translation tooling | Complete with human-review limitation |
| 4 — Voice | Sarvam/Gnani STT/TTS fallback, cache, deterministic matcher, audio limits, mocked tests | Complete for REST fallback paths |
| 5 — Weather/soil/feedback | Open-Meteo outlook, soil-card parsing fallback, SQLite aggregate feedback | Complete with missing live soil fixture |
| 6 — Frontend wiring | API client, proxy, enum mapping, offline rules, PWA shell, location, voice, soil-card, saved fields | Complete at integration level |
| 7 — Hardening/deploy prep | Readiness endpoint, headers, bundle budget, AppSail files, reports, regression checks | Complete with external-tool blockers |

## 4. Repository structure

```text
AGENTS.md                 permanent engineering and safety rules
PROGRESS.md               resumable phase checklist and blockers
README.md                 short developer overview
.env.example              names of required environment variables only
backend/app/main.py       FastAPI application, CORS, request guard, headers
backend/app/config.py     Pydantic settings and feature flags
backend/app/schemas.py    request/response contracts and enums
backend/app/routers/      health, crops, voice, outlook, soil, feedback routes
backend/app/services/     rules, ML, voice, weather, soil, feedback services
backend/app/data/         crops, reasons, languages, model metadata
backend/tests/            deterministic and opt-in live tests
frontend/src/             React screens, API client, offline engine, i18n
frontend/e2e/              Playwright mobile matrix and reports
ml/train.py               notebook-style explainable model training
scripts/                  translation and audio tooling
docs/                     deployment, live testing, feature, and report documents
```

## 5. End-to-end user flow

1. The PWA opens a splash screen and language picker.
2. The farmer selects a language and optionally provides location.
3. Location is used for the rainfall outlook; failure leaves manual rainfall selection available.
4. The farmer answers soil, season, rain, and water questions by tile or REST voice input.
5. The review screen confirms the four answers.
6. The backend receives the typed enums and optional soil-card values.
7. The deterministic rules engine filters crops by season, scores soil/season/rain/water, and returns the top three.
8. The UI shows fit, score, reasons, facts, sowing window, water need, duration, risk, and caution.
9. If the network fails, the frontend runs the same crop data through the offline rules engine.
10. The farmer may save a result, share it, scan a soil card, or submit a season check-in.

## 6. Recommendation algorithm

Each factor scores `1.0` for `best`, `0.5` for `ok`, and `0` otherwise. The configured score is:

```text
100 × (0.35 × soil + 0.30 × season + 0.20 × rain + 0.15 × water)
```

Season mismatch is a hard exclusion. Fit labels are `Very good fit`, `Good fit`, `Fair fit`, `Weak fit`, and `Poor fit`. When the strongest result is below 60, the API returns improvement hints for alternate water sources and the adjacent season. The `excluded[]` contract now gives low-ranked or season-ineligible crops a deterministic blocking factor in plain language. These explanations are not a substitute for agronomist review.

## 7. API inventory

| Endpoint | Purpose | Failure behavior |
| --- | --- | --- |
| `GET /health` | Liveness | Returns `{status: ok}` |
| `GET /ready` | Rules/model/DB readiness | Returns checks and `ready`/`not_ready` |
| `GET /crops` | Crop data for frontend/offline parity | Uses local data |
| `GET /languages` | Supported language catalog | Falls back to local catalog |
| `POST /recommend` | Ranked crop response | Validates enums and returns readable 422 |
| `POST /voice/transcribe` | REST audio transcription | Sarvam, Gnani, then tile fallback |
| `POST /voice/speak` | TTS audio | Sarvam, Gnani, then browser fallback |
| `GET /outlook` | Seasonal rainfall outlook | Returns null on provider failure |
| `POST /soil-card/parse` | Soil Health Card extraction | Sarvam, optional Gemini, then manual fallback |
| `POST /feedback` | Anonymous outcome record | SQLite parameterized insert |
| `GET /stats` | Aggregate feedback counts | No personal data returned |

## 8. Data and privacy design

- Provider keys are read from environment variables and ignored by Git.
- Audio is processed in memory and is not intentionally persisted.
- Voice transcripts are not logged.
- Feedback stores only anonymous ID, crop ID, outcome, optional district, and timestamp.
- SQL writes use parameters rather than string concatenation.
- File paths are constrained by explicit service paths; upload size/type validation is enforced at the route/middleware layer.
- CORS is restricted to `FRONTEND_ORIGIN`.
- Per-IP rate limits and request-size limits are applied by middleware.
- `X-Content-Type-Options` and a restrictive CSP are emitted by the API; HSTS is expected at the HTTPS terminating host.

## 9. ML implementation

The model is intentionally small and explainable. It trains on `Crop_recommendation.csv` using N, P, K, temperature, humidity, pH, and rainfall. A Random Forest is the main model, with Decision Tree and Logistic Regression baselines. The model is never the primary agronomy decision: it only adjusts covered crop scores by a clamped range of -10 to +10. It cannot revive a season-excluded crop.

The dataset is clean and benchmark performance must not be interpreted as real-field accuracy. Only cotton, maize, rice, and tur were covered among the eight requested crops. Ragi, jowar, groundnut, and sugarcane were uncovered and therefore receive no ML adjustment.

## 10. Internationalization and voice

The language catalog includes English plus the scheduled Indian language set with BCP-47-style codes, native names, scripts, review metadata, and provider capability lists. English is the source of truth. Missing keys fall back to English. Machine-translated files are marked unreviewed.

Sarvam Saaras and Gnani are used with provider fallback order. Sarvam Bulbul and Gnani TTS are used for speech output, with browser speech synthesis as a frontend fallback. The deterministic matcher uses localized labels, code-mixed forms, and common aliases such as `regur`, `kali mitti`, and `karisu`; it does not ask an LLM to interpret farm answers.

## 11. Testing strategy

Normal tests use mocks and local fixtures. Provider calls are isolated under `pytest -m live`, guarded by key presence and `LIVE_TEST_BUDGET`. The test layers are:

- unit tests for factor scores, fit labels, matching, fallback ordering, cache behavior, and validation;
- golden recommendation cases shared with the frontend offline engine;
- API tests for response shape, readable 422s, CORS/rate/request limits, feedback, stats, and readiness;
- live provider checks for Sarvam, Gnani, Open-Meteo, translation, HTTP contracts, and load;
- Vitest for frontend rule parity;
- Playwright for mobile layout/accessibility checks.

## 12. Final verification status

| Check | Result |
| --- | --- |
| Backend pytest | 60 passed, 28 skipped |
| Live pytest | 1 passed, 28 skipped in the last local run |
| TypeScript | Passed |
| Vitest | 3 passed |
| Frontend build | Passed |
| Bundle budget | 269,512 bytes under 358,400-byte limit |
| Real HTTP load | 50 calls; p50 607.98 ms; p95 647.46 ms; 0 errors |
| Secrets/media scan | No matching key patterns or image/audio files found |
| Ruff | Blocked: not installed in active environment |
| pip-audit | Blocked: not installed |
| pnpm audit | Blocked: no lockfile and registry DNS failure |
| Lighthouse | Blocked: unavailable in environment |
| Playwright | 48 attempted; failed before usable assertions completed |
| Vision/Gemini live soil-card test | Blocked: genuine fixture absent |

## 13. Deployment readiness

Deployment files are prepared but no deployment has been run. The backend can be started locally with `python backend/run.py`; AppSail preparation reads `X_ZOHO_CATALYST_LISTEN_PORT` and defaults to port 9000. The exact manual sequence, environment checklist, static-host build steps, and smoke tests are in `docs/DEPLOY.md`.

## 14. Acceptance matrix

| Acceptance area | Decision |
| --- | --- |
| College mini-project architecture | Satisfied |
| Explainable crop ranking | Satisfied by deterministic rules |
| Offline fallback | Implemented and unit-tested |
| Provider fallback | Implemented and live-tested where credentials/provider inputs existed |
| Agronomy correctness | Not certified; human source review required |
| Production security audit | Not certified; two audit tools and network audit were blocked |
| Mobile UX certification | Not certified; Playwright matrix did not complete |
| Deployment | Prepared only; intentionally not executed |

## 15. Final conclusion

Crop Advisor is a substantial working prototype with a complete local architecture, deterministic recommendation core, PWA frontend, provider integrations, multilingual/voice support, testing scaffolding, and deployment preparation. It should be presented as an explainable college project and field-test candidate—not as a validated agronomy service—until the listed human, device, provider, and security verification steps are completed.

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
