import { describe, expect, it } from "vitest";
import golden from "../../../backend/tests/golden.json";
import { offlineRecommend, scoreCrop, Soil, Season, Rain, Water } from "./rules";

describe("offline crop rules", () => {
  it("scores every backend golden input without crashing", () => {
    for (const input of golden) {
      expect(
        offlineRecommend(input as { soil: Soil; season: Season; rain: Rain; water: Water }).length,
      ).toBeGreaterThan(0);
    }
  });

  it("never returns a crop outside the requested season", () => {
    const result = offlineRecommend({
      soil: Soil.Black,
      season: Season.Rabi,
      rain: Rain.Medium,
      water: Water.Rainfed,
    });
    expect(
      result.every(
        ({ crop }) =>
          (crop.season.best as string[]).includes(Season.Rabi) ||
          (crop.season.ok as string[]).includes(Season.Rabi),
      ),
    ).toBe(true);
  });

  it("returns null for a hard season mismatch", () => {
    expect(
      scoreCrop(
        {
          season: { best: [Season.Kharif], ok: [] },
          soil: { best: [], ok: [] },
          rain: { best: [], ok: [] },
          water: { best: [], ok: [] },
        } as never,
        { soil: Soil.Black, season: Season.Rabi, rain: Rain.Low, water: Water.Rainfed },
      ),
    ).toBeNull();
  });
});
