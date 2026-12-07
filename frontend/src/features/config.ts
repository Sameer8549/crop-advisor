// Enable individually after integration acceptance; unit evidence alone is not Phase 8 acceptance.
export const farmerFeatureFlags = {
  whatIf: import.meta.env.VITE_FEATURE_WHAT_IF === "true",
  otherCrops: import.meta.env.VITE_FEATURE_OTHER_CROPS === "true",
  seasonMemory: import.meta.env.VITE_FEATURE_SEASON_MEMORY === "true",
  sowingForecast: import.meta.env.VITE_FEATURE_SOWING_FORECAST === "true",
};
