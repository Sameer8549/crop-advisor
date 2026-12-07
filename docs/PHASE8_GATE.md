# Phase 8 acceptance gate

This checklist describes outstanding acceptance work. `docs/TEST_RESULTS.md` is the source of executed-check evidence. A successful limited suite does not satisfy a broader requirement.

| Requirement | Current gap | Owner |
| --- | --- | --- |
| Full mobile matrix | Device/language/text/contrast Cartesian selection exists; complete execution and missing runtime state scenarios remain open. Interrupted/filtered runs do not establish full acceptance | Codex |
| Real backend UI flows | Actual recommendation/save/reload passed; voice, upload, offline replay and all requested locales still need complete acceptance | Codex |
| Soil-card provider extraction | Actual blank-card assertions ran and exposed provider 404/401. A completed card and reviewed expected values are still required | Codex/provider and user |
| Lighthouse interactive screens | Stateful flow now measures real screens and backend results. Cold startup remains below target; current JSON and report retain failures | Codex |
| What-if, offline queue, forecast timeline, season memory | Implementations and unit checks exist. Queue is wired; other UI flags remain off pending browser acceptance | Codex |
| Why-not UI | Backend and UI exist; UI is flagged off pending browser acceptance and translations | Codex |
| Realtime voice | Provider/WebSocket deployment capability verification and proxy implementation remain | Codex |
| Mandi prices | Requires DATA_GOV_IN_API_KEY; keep disabled until configured and verified | User and Codex |
| Agronomy data | TODO-VERIFY values require sourced approval | Agriculture expert |
| Language review | Machine translations require native-speaker approval | Native speakers |
| Farmer trials | Require participant consent and observed field usage | User and farmers |

Deployment remains prohibited until explicitly authorized. Phase 8 remains IN PROGRESS while these requirements lack acceptance evidence.
