# Feature flags and farmer-facing extensions

Each feature is controlled by backend settings or a frontend capability check. Disabled provider integrations fail closed and retain a manual/offline path.

| Feature | Status | Flag / fallback |
| --- | --- | --- |
| Live Sarvam realtime STT | Planned | `feature_realtime_voice=false`; REST STT fallback |
| Results what-if mode | Implemented, flagged off pending browser acceptance | frontend `farmerFeatureFlags.whatIf=false`; local rules engine |
| Offline queue | Implemented and wired; browser acceptance pending | IndexedDB feedback/anonymous field metadata, reconnect and Background Sync; failed sends retained |
| Why not? excluded-crop explanations | Backend and UI implemented; UI flagged off pending acceptance | frontend `farmerFeatureFlags.otherCrops=false`; English fallback is labelled |
| Forecast sowing days | Forecast service/component wired; UI flagged off pending browser acceptance | `/forecast`; rain-expected/dry labels are weather only, not verified sowing advice |
| Season memory and rotation | Actual-result memory implemented, flagged off pending acceptance | frontend `farmerFeatureFlags.seasonMemory=false`; no unverified rotation crop is suggested |
| Agmarknet indicative prices | Disabled | `feature_mandi_prices=false`; requires `DATA_GOV_IN_API_KEY` |
| Device share card / WhatsApp fallback | Existing capability | Web Share, then `wa.me` or image download |
| Kisan Call Centre | Number documented; UI integration not yet verified | `tel:18001801551`; requires final UI acceptance |
| District auto-detect | Disabled | `feature_district_lookup=false`; manual district selection retained |

Provider APIs, prices, and agronomy claims must remain behind their flags and live-test budget. No price is used for crop ranking.

The frontend flags are independently configurable at build time using
`VITE_FEATURE_WHAT_IF`, `VITE_FEATURE_OTHER_CROPS`, `VITE_FEATURE_SEASON_MEMORY`
and `VITE_FEATURE_SOWING_FORECAST`. Only the exact value `true` enables a flag;
unset values keep the default off. Restart Vite or rebuild after changes.
Backend capability flags remain separate. Enabling a UI flag does not certify
agronomy or bypass provider/manual fallbacks.
