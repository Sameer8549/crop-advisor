# User actions required for Phase 8A

Only the laptop owner can complete these steps:

1. Put `SARVAM_API_KEY` and `GNANI_API_KEY` in `backend/.env`. Add `GEMINI_API_KEY` only if Gemini fallback testing is wanted. Never paste values into reports.
2. Add a genuine Soil Health Card image at `backend/tests/fixtures/soil_card.jpg`. Do not generate a synthetic fixture.
3. From the repository root, run `powershell -ExecutionPolicy Bypass -File .\scripts\setup_windows.ps1`.
4. Then run `powershell -ExecutionPolicy Bypass -File .\scripts\verify_windows.ps1`.
5. Paste `docs/TEST_RESULTS.md` back for review.

Phase 8A stays IN PROGRESS until the returned report has real results for all required checks.
