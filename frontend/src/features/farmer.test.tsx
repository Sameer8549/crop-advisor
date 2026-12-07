import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import crops from "../../../backend/app/data/crops.json";
import { OtherCrops, SeasonMemory, WhatIf } from "./FarmerFeatures";
import {
  cropLabel,
  rerank,
  rankingChanges,
  scenarioOptions,
  seasonRecord,
  type FieldAnswers,
} from "./farmer";
import { farmerFeatureFlags } from "./config";

const answers: FieldAnswers = {
  soil: "Black / Regur",
  season: "Kharif",
  rain: "Medium",
  water: "Rainfed only",
};
afterEach(() => vi.unstubAllGlobals());

describe("local what-if", () => {
  it("offers all four factors and describes real ranking changes", () => {
    expect(Object.keys(scenarioOptions)).toEqual(["soil", "season", "rain", "water"]);
    expect(rankingChanges(answers, answers)).toEqual([]);
    const changed = { ...answers, rain: "High", water: "Canal" };
    expect(rankingChanges(answers, changed).length).toBeGreaterThan(0);
    const before = rerank(answers);
    rerank(changed).forEach(({ crop }, index) => {
      const previous = before.findIndex((item) => item.crop.id === crop.id);
      if (previous >= 0 && previous !== index)
        expect(rankingChanges(answers, changed)).toContain(
          `${crop.names.en} moves from position ${previous + 1} to ${index + 1}`,
        );
    });
  });
  it("reranks a changed scenario without requests or mutating original answers", () => {
    const fetch = vi.fn(() => {
      throw new Error("Network is forbidden");
    });
    vi.stubGlobal("fetch", fetch);
    const original = Object.freeze({ ...answers });
    const before = rerank(original);
    const after = rerank({ ...original, rain: "High", water: "Canal" });
    expect(before.map((item) => item.crop.id)).not.toEqual(after.map((item) => item.crop.id));
    expect(after.map((item) => item.score)).toEqual(
      after.map((item) => item.score).sort((a, b) => b - a),
    );
    expect(original).toEqual(answers);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("matches existing rule weights for each returned crop", () => {
    const input = { soil: "clay", season: "kharif", rain: "high", water: "canal" };
    for (const { crop, score } of rerank({
      soil: "Clay",
      season: "Kharif",
      rain: "High",
      water: "Canal",
    })) {
      const factor = (group: { best: string[]; ok: string[] }, value: string) =>
        group.best.includes(value) ? 1 : group.ok.includes(value) ? 0.5 : 0;
      expect(score).toBeCloseTo(
        100 *
          (0.35 * factor(crop.soil, input.soil) +
            0.3 * factor(crop.season, input.season) +
            0.2 * factor(crop.rain, input.rain) +
            0.15 * factor(crop.water, input.water)),
      );
      expect(crops.some((item) => item.id === crop.id)).toBe(true);
    }
  });
  it("uses the requested season and accepts canonical input from stored records", () => {
    const result = rerank({ soil: "black", season: "rabi", rain: "low", water: "rainfed" });
    expect(result).toHaveLength(3);
    expect(
      result.every(({ crop }) => [...crop.season.best, ...crop.season.ok].includes("rabi")),
    ).toBe(true);
  });
  it.each(["soil", "season", "rain", "water"] as const)(
    "rejects incomplete or unknown %s rather than inventing defaults",
    (key) => {
      expect(rerank({ ...answers, [key]: "" })).toEqual([]);
      expect(rerank({ ...answers, [key]: "unknown" })).toEqual([]);
    },
  );
  it("renders a named native modal and provenance for unverified scores", () => {
    const html = renderToStaticMarkup(<WhatIf answers={answers} locale="ta-IN" />);
    expect(html).toContain('aria-labelledby="what-if-title"');
    expect(html).toContain("<dialog");
    expect(html).toContain("TODO-VERIFY");
    expect(html).toContain("backend/app/data/crops.json");
    expect(html).toContain("Your saved result and answers stay unchanged");
  });
});

describe("backend Other crops", () => {
  it("renders exact backend reasons and factors with English fallback", () => {
    const html = renderToStaticMarkup(
      <OtherCrops
        excluded={[
          { name: "Rice", reason: "Water does not match this rule", blocking_factor: "water" },
        ]}
      />,
    );
    expect(html).toContain('lang="en"');
    expect(html).toContain("Other crops (1)");
    expect(html).toContain("Water does not match this rule");
    expect(html).toContain("Blocking factor: water");
  });
  it("keeps absence of backend exclusions explicit", () => {
    expect(renderToStaticMarkup(<OtherCrops excluded={[]} />)).toContain(
      "No exclusion reasons available",
    );
  });
  it("escapes server content", () => {
    const html = renderToStaticMarkup(
      <OtherCrops
        excluded={[{ name: "<script>", reason: "<img onerror=alert(1)>", blocking_factor: "soil" }]}
      />,
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img");
  });
  it("resolves full locale, short locale, English, then the supplied crop name", () => {
    expect(cropLabel({ "hi-IN": "full", hi: "short", en: "English" }, "hi-IN", "name")).toBe(
      "full",
    );
    expect(cropLabel({ hi: "short", en: "English" }, "hi-IN", "name")).toBe("short");
    expect(cropLabel({ en: "English" }, "ta-IN", "name")).toBe("English");
    expect(cropLabel({}, "ta-IN", "name")).toBe("name");
  });
});

describe("season memory", () => {
  it("captures the selected result and a detached snapshot of actual answers", () => {
    const mutable = { ...answers };
    const record = seasonRecord(
      { name: "Maize", fit: "Fair fit" },
      mutable,
      "Backend rules test-version",
      "2026-12-07T00:00:00Z",
    );
    mutable.rain = "High";
    expect(record.crop).toBe("Maize");
    expect(record.answers.rain).toBe("Medium");
    expect(JSON.parse(JSON.stringify(record))).toEqual(record);
    const html = renderToStaticMarkup(
      <SeasonMemory
        record={record}
        checkIn={{ answer: "Okay", note: "I planted half the field", date: "7/12/2026" }}
      />,
    );
    for (const text of [
      "Maize",
      "Kharif",
      "Black / Regur",
      "Medium",
      "Rainfed only",
      "Backend rules test-version",
      "I planted half the field",
      "7/12/2026",
      "TODO-VERIFY",
      "no approved rotation source",
    ])
      expect(html).toContain(text);
  });
  it("does not fabricate input history or check-ins for older records", () => {
    const html = renderToStaticMarkup(<SeasonMemory />);
    expect(html).toContain("inputs were not saved");
    expect(html).toContain("No farmer check-in saved yet");
    expect(html).not.toContain("Kharif");
  });
  it("keeps feature defaults off pending integration acceptance", () => {
    expect(farmerFeatureFlags).toEqual({
      whatIf: false,
      otherCrops: false,
      seasonMemory: false,
      sowingForecast: false,
    });
  });
});
