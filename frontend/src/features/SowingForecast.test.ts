import { afterEach, expect, it, vi } from "vitest";
import { loadForecast } from "./SowingForecast";

afterEach(() => vi.unstubAllGlobals());

function forecast() {
  return {
    source: "https://open-meteo.com/",
    timezone: "Asia/Kolkata",
    days: Array.from({ length: 7 }, (_, index) => ({
      date: `2026-12-${String(index + 1).padStart(2, "0")}`,
      precipitation_mm: index,
      label: index ? "rain-expected" : "dry",
    })),
  };
}

it("accepts a complete labelled seven-day forecast", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(forecast())));
  expect((await loadForecast(12, 77))?.days).toHaveLength(7);
});

it("does not call the network when offline or coordinates are invalid", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("navigator", { onLine: false });
  expect(await loadForecast(12, 77)).toBeNull();
  vi.stubGlobal("navigator", { onLine: true });
  expect(await loadForecast(100, 77)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("hides incomplete and inconsistent provider data", async () => {
  const value = forecast();
  value.days[0].precipitation_mm = -1;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(value)));
  expect(await loadForecast(12, 77)).toBeNull();
});

it("hides network failures", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await loadForecast(12, 77)).toBeNull();
});
