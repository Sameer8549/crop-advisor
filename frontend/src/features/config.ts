export const farmerFeatureFlags = {
  whatIf: (import.meta.env.VITE_FEATURE_WHAT_IF ?? "true") === "true",
  otherCrops: (import.meta.env.VITE_FEATURE_OTHER_CROPS ?? "true") === "true",
  seasonMemory: (import.meta.env.VITE_FEATURE_SEASON_MEMORY ?? "true") === "true",
  sowingForecast: (import.meta.env.VITE_FEATURE_SOWING_FORECAST ?? "true") === "true",
};
