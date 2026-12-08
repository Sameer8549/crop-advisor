export const farmerFeatureFlags = {
  whatIf: import.meta.env.VITE_FEATURE_WHAT_IF !== "false",
  otherCrops: import.meta.env.VITE_FEATURE_OTHER_CROPS !== "false",
  seasonMemory: import.meta.env.VITE_FEATURE_SEASON_MEMORY !== "false",
  sowingForecast: import.meta.env.VITE_FEATURE_SOWING_FORECAST !== "false",
};
