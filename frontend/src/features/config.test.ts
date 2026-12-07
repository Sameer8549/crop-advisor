import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("enables each farmer feature independently with an explicit build flag", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_FEATURE_WHAT_IF", "true");
  vi.stubEnv("VITE_FEATURE_OTHER_CROPS", "false");
  vi.stubEnv("VITE_FEATURE_SEASON_MEMORY", "false");
  vi.stubEnv("VITE_FEATURE_SOWING_FORECAST", "false");
  const { farmerFeatureFlags } = await import("./config");
  expect(farmerFeatureFlags).toEqual({
    whatIf: true,
    otherCrops: false,
    seasonMemory: false,
    sowingForecast: false,
  });
});

it("does not enable features for truthy-looking unapproved values", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_FEATURE_WHAT_IF", "false");
  vi.stubEnv("VITE_FEATURE_OTHER_CROPS", "1");
  vi.stubEnv("VITE_FEATURE_SEASON_MEMORY", "TRUE");
  vi.stubEnv("VITE_FEATURE_SOWING_FORECAST", "yes");
  const { farmerFeatureFlags } = await import("./config");
  expect(Object.values(farmerFeatureFlags)).toEqual([false, false, false, false]);
});
