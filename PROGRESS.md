# Crop Advisor progress

Active checkout: `C:\Projects\crop-advisor`, branch `main`. No deployment has run.

Executed check counts belong in `docs/TEST_RESULTS.md`. Implementation alone does not establish live-provider or complete mobile acceptance.

## Phases

| Phase | Status | Evidence and remaining boundary |
| --- | --- | --- |
| 0 Setup | DONE | Structure, contributor rules, tracked lockfile and environment templates |
| 1 Backend core | DONE | Weighted rules, season exclusion, validation and golden cases; agronomy remains TODO-VERIFY |
| 2 ML | DONE | Real-data training, capped integration and runtime version guard. Dataset covers cotton, maize, rice and tur only |
| 3 Languages | BLOCKED | Catalog, reviewed English/Kannada/Hindi sources and fallback exist. Full translation generation and native review are incomplete |
| 4 Voice | BLOCKED | REST adapters, fallback, cache and matcher exist. Corrected exact Hindi soil round-trip passed; complete prompts/languages/recordings/UI coverage remains open |
| 5 Outlook / Soil card / Feedback | BLOCKED | Mocked checks exist; actual Vision returned 404 and Gemini 401. Blank NCERT fixture cannot validate positive extraction |
| 6 Frontend wiring | IN PROGRESS | Real recommendation/save/reload passed. Queue and forecast integration exist; complete provider/UI/offline acceptance remains open |
| 7 Hardening and deploy prep | IN PROGRESS | Readiness, headers, pins and preparation files exist. Full security, performance and mobile acceptance is incomplete |
| 8A Verification repair | IN PROGRESS | Python 3.11, installs and audits executed; collector status/redaction/persistence fixes have tests. Overall NOT READY |

## Current work and owners

- IN PROGRESS — Tamil and Telugu onboarding and questionnaire now load dedicated locale catalogs. Structural catalog tests pass. Remaining hard-coded screens, backend recommendation translations and native review still need work. Browser matrix selects each locale's own copy.

- IN PROGRESS — December 9 follow-up: frontend and backend localhost health both responded. A live forecast through the frontend proxy returned seven days for the Bengaluru test coordinates. A separate budgeted live run had five passing checks and three failures: forecast returned no result, and Kannada and Tamil speech round-trips failed. Provider reliability is still open. The existing NCERT fixture is blank and cannot establish correct extraction of completed-card readings.

- IN PROGRESS — Home now uses the GPS seven-day forecast alongside the seasonal estimate. Seasonal responses no longer overwrite questionnaire answers. Crop posters have reduced-motion-aware leaf and fruit animation. Browser wiring and live provider tests are separate acceptance checks.

- IN PROGRESS — Replaced the status-screen demos with browser connection status and real navigation. Redesigned the in-app mark and moved poster content and controls into document flow. Manual soil-card edits now apply only after confirmation. Playwright captures the phone workflow and checks the actual recommendation request. Provider verification and the complete device matrix remain open.

- IN PROGRESS — Farmer product revision: the picker offers English, Kannada, Hindi, Telugu and Tamil. Manual locations use actual entered names and the home rainfall display uses a returned estimate. Camera capture sends real frame pixels. Full Tamil/Telugu UI translation, live provider latency, sourced crop expansion, and real-device camera/scan checks remain open.

- DONE — Restored dependencies and browser binaries outside OneDrive. No current dependency-install blocker is claimed.
- DONE — Fixed preview proxy, speech form contract, upload-size allowance and trusted-proxy handling.
- DONE — Integrated anonymous field sync and durable offline queue; fixed queue types and reconnect race.
- DONE — Corrected generic-soil aliases, merged English code-mixed labels and added explicit Tamil/Marathi transliterations. Exact Hindi/Tamil/Marathi field/value tests passed focused live reruns.
- DONE — Fixed dialog names, keyboard comparison scrolling, small targets, selected-tile contrast and closed Why-sheet visibility. Focused Chromium flow passed; full coverage remains open.
- DONE — Generated ignored PWA icons; actual manifest/service-worker installability passed, including first-load control.
- DONE — Landscape questionnaire obstruction and results clipping corrected; focused largest-text/high-contrast Kannada Chromium flow passed. Full-matrix and other-browser acceptance remain open.
- IN PROGRESS — Complete mobile Cartesian coverage and screenshots. Interrupted Chromium selection is partial evidence, not full acceptance. Owner: Codex.
- IN PROGRESS — Lighthouse: current actual JSON passes installability, accessibility, best practices and SEO; performance remains below target. Owner: Codex.
- BLOCKED — Firefox crashes on a blank page before app navigation with a SWGL framebuffer error; a graphics-only workaround failed. Exact laptop command is in `docs/RUN_ON_LAPTOP.md`. Chromium/WebKit diagnostics passed but do not establish complete coverage.
- IN PROGRESS — What-if supports four factors and actual ranking-change descriptions. What-if, Other crops, memory and forecast UI remain flagged off pending browser acceptance. Owner: Codex.
- NOT STARTED — Realtime partial-transcript UI and complete real-provider browser flows. REST/manual fallback is available. Owner: Codex.
- DONE - Sarvam extracted all four independently transcribed readings from the Kullu results table. Local fixture and reproducibility details: docs/SOIL_CARD_FIXTURE.md.
- DONE - Corrected the Sarvam status URL and verified completed-card extraction live.
- BLOCKED — Gemini extraction returned 401. Owner: user/provider to authorize the ignored local credential.
- BLOCKED — Mandi credential is missing. District auto-detect stays disabled pending terms/capability review; manual selection remains.
- BLOCKED — Agronomy, rotation guidance, native-language copy and real farmer usefulness need expert/native/farmer review. No reviews or values are fabricated.

## Resume and final gate

1. Read `AGENTS.md`, this file and `docs/TEST_RESULTS.md`.
2. Finish the landscape regression, then run every browser combination and system state; do not substitute samples for the full matrix.
3. Finish provider/UI flows and flagged-feature acceptance, retaining actual failure and skip reasons.
4. Run isolated Lighthouse and security checks after final relevant changes.
5. Regenerate reports from evidence; commit and push each logical step.
6. Phase 8 remains IN PROGRESS. Never deploy without a new explicit instruction.
- Weather recovery: Chromium passed the GPS → 503 → manual retry → seven forecast days flow with mocked weather responses. Production build passed. The two targeted Tamil/Telugu small-phone checks passed; full matrix remains open.
- Positive soil-card validation uses a separate anonymized backend/tests/fixtures/soil_card_completed.jpg and soil_card_completed.expected.json with four independently transcribed numeric fields (n, p, k, ph). The blank NCERT card remains a negative control. Both providers require the completed fixture for positive acceptance.
- Mobile matrix: 2 passed, 1 hit the whole-journey deadline on the thanks screen, 1 interrupted and 716 unrun. Extended only the 22-screen journey deadline. The previously timed-out 360x640 English Chromium case passed on its own in 52.7 seconds.
- Recording now ends on a second tap or the 14-second guard. Step changes cancel capture and stale results; microphone errors stay visible. Chromium passed the real MediaRecorder test with generated input and mocked transcription. TypeScript, lint, 41 Vitest checks and build passed. Live recognition remains open.
- Speech and soil-card upload handlers perform blocking provider work in the FastAPI worker pool. ASGI regression tests checked both handlers run outside the event-loop thread. Backend non-live suite passed (158); Ruff check and format passed.
- Telugu black-soil spaced spelling is matched. The focused Sarvam Telugu synthesis/transcription/matcher round trip passed after the correction.
- Seasonal weather: the archive returned HTTP 429 during diagnostics. Reused each location download for all three seasons. Stricter live acceptance for eight locations and three seasons passed with eight outbound requests; null responses now fail acceptance. Daily forecast reliability is a separate check.
- Daily forecast live verification passed for eight Karnataka locations. Each returned seven days beginning today in India, with a successful cache read. Provider availability over longer periods remains unmeasured.
- Product implementation: localized field options and answer review, applied real seasonal rainfall to untouched answers, preserved farmer overrides, enabled offline scenario comparison, exclusion explanations, season memory and results forecasts by default. Stopped the matrix and skipped verification suites on request.
- Seven-day rainfall planner now sums the returned daily precipitation values and displays the dates, daily labels, weekly total and recovery states in the selected language. Refreshed the local frontend bundle; verification suites were intentionally skipped.
- Home now places Find my crop ahead of the forecast and shows animated grain along the field furrows, respecting reduced motion and data saver.
- Field guides now link to IMD district advisories, TNAU millet research and the Gadag ICAR-CRIDA plan from Home.
- Localized camera, extraction fallback and soil value review in all five UI languages. Farmers can upload an existing JPEG or PNG. Manual review uses the same pH interval (3 to 10) as extraction.
- Implemented live microphone PCM streaming to Sarvam via a bounded backend WebSocket, interim transcript display, final tile matching, and recorded-answer REST fallback. TypeScript and production build passed. Live browser/provider streaming remains unverified.
- The recommendation loading screen is localized in all five app languages and announces progress to assistive technology. Gemini fallback still requires a credential accepted by the configured endpoint.
- Localized Settings and How it works section headings in all five languages. Body copy still needs translation. Added FAO sunflower water-demand evidence to docs/CROP_SOURCES.md. District rainfall and irrigation fit still need sources before scoring.
- The four How it works explanations are localized in all five languages.
- Settings labels, descriptions and text-size accessibility names are translated in all five locales.
- Gemini completed-card live verification reran with backend/.env and returned HTTP 401. An accepted Gemini Developer API credential is required for positive live fallback verification.
- Low-match results now explain closest crops or an empty season in all five app languages. Additional crop fit values remain pending district-specific evidence.
- Low-match improvement hints now use localized water and season labels when the backend provides the structured option. 159 non-live backend tests passed.
- Result poster actions and crop navigation labels are translated in all five app languages.
- Localization gate remains open. Online match explanations, improvement hints and exclusion reasons use five-language templates. Rules suite passed (36). Hardcoded frontend copy and complete key parity still need work.
- Replaced Gemini with Groq Vision (GROQ_API_KEY). Sarvam remains primary and manual entry is the final fallback.
- Verification regression pass: 159 non-live backend tests passed. Corrected invalid feature flag handling and updated the enabled-default expectation. All 41 frontend tests and lint passed after the fix.
- Phase 1 static gate: zero findings. TypeScript, lint, build, 41 frontend tests and 36 ranking tests passed. Runtime localization remains to be verified.
- Phase 2 BLOCKED: the existing catalog has no numeric thresholds or per-crop irrigation weights. Ranking all 11 needs source-backed calibration from seasonal rainfall and available irrigation to local crop suitability plus geographic scoping. Phases 3-5 are held by the sequential release gate.
- Phase 3 backend: 163 non-live tests passed. Groq completed-card live test passed. Mocked 429 with/without Retry-After, 503 and read timeout each returned manual entry after one Groq attempt. Browser verification of all five failure notices remains pending.
