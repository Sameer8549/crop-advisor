# Feature flags and farmer-facing extensions

Each feature is controlled by backend settings or a frontend capability check. Disabled provider integrations fail closed and retain a manual/offline path.

| Feature | Status | Flag / fallback |
| --- | --- | --- |
| Live Sarvam realtime STT | Planned | `feature_realtime_voice=false`; REST STT fallback |
| Results what-if mode | Planned | `feature_what_if=true`; local rules engine |
| Online status and offline queue | Planned | `feature_offline_sync=true`; localStorage queue |
| Why not? excluded-crop explanations | Contract added | `feature_why_not=true`; deterministic blocking factor |
| Forecast sowing days | Planned | `feature_sowing_forecast=true`; forecast endpoint, clearly labelled |
| Season memory and rotation | Planned | `feature_season_memory=true`; rotation remains `TODO-VERIFY` |
| Agmarknet indicative prices | Disabled | `feature_mandi_prices=false`; requires `DATA_GOV_IN_API_KEY` |
| Device share card / WhatsApp fallback | Existing capability | Web Share, then `wa.me` or image download |
| Kisan Call Centre | Available | `tel:18001801551`; official number verified from government sources |
| District auto-detect | Disabled | `feature_district_lookup=false`; manual district selection retained |

Provider APIs, prices, and agronomy claims must remain behind their flags and live-test budget. No price is used for crop ranking.
