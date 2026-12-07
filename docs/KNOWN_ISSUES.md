# Open verification issues

Phase 8 remains IN PROGRESS. Executed results, including failures, are in `TEST_RESULTS.md`.

| Issue | Evidence / boundary | Owner and next action |
| --- | --- | --- |
| Sarvam document extraction | Actual blank-card request returned HTTP 404 | Codex/provider: confirm the documented endpoint is available to this account; do not substitute an invented endpoint |
| Gemini extraction | Actual request returned HTTP 401 | User: configure an authorized Gemini key in ignored `backend/.env`, then run `scripts/verify_windows.ps1` |
| Positive soil-card extraction | Public NCERT sample has blank cells | User: provide a completed card and reviewed expected values with permission to use it |
| Full mobile acceptance | Expanded matrix has actual accessibility failures; later corrections require complete rerun | Codex: `pnpm --dir frontend exec playwright test` |
| Firefox host graphics | Blank-page reproduction crashes before app navigation: `RenderCompositorSWGL failed mapping default framebuffer, no dt`. Disabling D3D11 SWGL did not resolve it | Host/browser owner: run the documented Firefox check on a full desktop graphics environment; do not label this an app assertion pass |
| Lighthouse acceptance | Installability passed after icon/control fixes; cold startup remains below target. Valid robots file replaced the HTML fallback | Codex: run isolated Lighthouse against current preview/backend and retain below-target scores |
| Snapshot performance | Lighthouse snapshots do not measure navigation performance | Codex: preserve null for unsupported snapshot performance; do not label it a measured zero or a pass |
| Optional integrations | Mandi credential unavailable; realtime/district integrations remain disabled | User/provider and Codex: verify credentials/terms/capability before enabling |
| Language and synonym coverage | Only reviewed UI sources and a subset of native synonym files exist. English fallback does not prove all-language voice support | Codex/native reviewers: complete generation, native synonyms and review |
| Collector saved API override | Saved API URL bypassed the temporary backend during diagnostics | Fixed with same-origin verification config and regression test; earlier failures are retained as history |
| Agronomy and translations | Unreviewed values remain TODO-VERIFY | Agriculture expert/native reviewers: source and approve values |

No missing agronomy value or completed card was fabricated to close these gates.
