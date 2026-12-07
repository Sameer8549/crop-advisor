# User actions required for Phase 8A

Only the laptop owner can complete these steps:

1. Credentials were copied into the ignored `backend/.env` in `C:\Projects\crop-advisor`. Never paste values into reports. Replace/rotate them locally when needed.
2. The downloaded NCERT fixture at `backend/tests/fixtures/soil_card.jpg` is a blank example. To verify positive nutrient extraction, provide a completed card with reviewed expected values and permission to use it. A blank-card test cannot certify positive extraction. Do not generate a synthetic fixture.
3. From the repository root, run `powershell -ExecutionPolicy Bypass -File .\scripts\setup_windows.ps1`.
4. Then run `powershell -ExecutionPolicy Bypass -File .\scripts\verify_windows.ps1`.
5. Paste `docs/TEST_RESULTS.md` back for review.

Phase 8A stays IN PROGRESS until the returned report has real results for all required checks.
