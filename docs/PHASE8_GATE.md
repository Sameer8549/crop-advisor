# Phase 8 acceptance gate

This checklist describes outstanding acceptance work. `docs/TEST_RESULTS.md` is the source of executed-check evidence. A successful limited suite does not satisfy a broader requirement.

| Requirement | Current gap | Owner |
| --- | --- | --- |
| Full mobile matrix | Existing suite covers selected screens/viewports and separate language cases, not the complete Cartesian matrix; text sizes and contrast combinations need coverage | Codex |
| Real backend UI flows | Backend must remain running throughout browser tests; preview must route API traffic to it | Codex |
| Soil-card provider extraction | Fixture presence is tested, provider extraction is not yet asserted | Codex |
| Lighthouse interactive screens | Initial route audit cannot represent home, question, results and settings | Codex |
| What-if, offline queue, forecast timeline, season memory | Flags and plans are not implementations | Codex |
| Why-not UI | Backend contract exists; frontend still needs rendering and translations | Codex |
| Realtime voice | Provider/WebSocket deployment capability verification and proxy implementation remain | Codex |
| Mandi prices | Requires DATA_GOV_IN_API_KEY; keep disabled until configured and verified | User and Codex |
| Agronomy data | TODO-VERIFY values require sourced approval | Agriculture expert |
| Language review | Machine translations require native-speaker approval | Native speakers |
| Farmer trials | Require participant consent and observed field usage | User and farmers |

Deployment remains prohibited until explicitly authorized. Phase 8 remains IN PROGRESS while these requirements lack acceptance evidence.
