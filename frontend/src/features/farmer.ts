import { offlineRecommend, type Soil, type Season, type Rain, type Water } from "../engine/rules";

export type FieldAnswers = { soil: string; season: string; rain: string; water: string };
export type SeasonRecord = {
  crop: string;
  fit: string;
  answers: FieldAnswers;
  savedAt: string;
  source: string;
};
export type CheckIn = { answer: string; note: string; date: string };
const values = {
  soil: {
    "Black / Regur": "black",
    Red: "red",
    Alluvial: "alluvial",
    Sandy: "sandy",
    Laterite: "laterite",
    Clay: "clay",
  },
  season: { Kharif: "kharif", Rabi: "rabi", Zaid: "zaid" },
  rain: { Low: "low", Medium: "medium", High: "high" },
  water: {
    "Rainfed only": "rainfed",
    Borewell: "borewell",
    Canal: "canal",
    "Tank or pond": "tank",
    "Drip or sprinkler": "drip",
  },
} as const;
export const scenarioOptions = {
  rain: Object.keys(values.rain),
  water: Object.keys(values.water),
};
export function rerank(answers: FieldAnswers) {
  const mapped = Object.fromEntries(
    Object.entries(values).map(([key, options]) => {
      const value = answers[key as keyof FieldAnswers];
      return [key, (options as Record<string, string>)[value] ?? value.toLowerCase()];
    }),
  );
  if (
    Object.entries(values).some(
      ([key, options]) => !Object.values(options).includes(mapped[key] as never),
    )
  )
    return [];
  return offlineRecommend(mapped as { soil: Soil; season: Season; rain: Rain; water: Water });
}
export function cropLabel(names: Record<string, string>, locale: string, fallback: string) {
  return names[locale] || names[locale.split("-")[0]] || names.en || fallback;
}
export function seasonRecord(
  crop: { name: string; fit: string },
  answers: FieldAnswers,
  source: string,
  savedAt: string,
): SeasonRecord {
  return { crop: crop.name, fit: crop.fit, answers: { ...answers }, source, savedAt };
}
