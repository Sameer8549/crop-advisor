import crops from "../../../backend/app/data/crops.json";

export const enum Soil {
  Black = "black",
  Red = "red",
  Alluvial = "alluvial",
  Sandy = "sandy",
  Laterite = "laterite",
  Clay = "clay",
}
export const enum Season {
  Kharif = "kharif",
  Rabi = "rabi",
  Zaid = "zaid",
}
export const enum Rain {
  Low = "low",
  Medium = "medium",
  High = "high",
}
export const enum Water {
  Rainfed = "rainfed",
  Borewell = "borewell",
  Canal = "canal",
  Tank = "tank",
  Drip = "drip",
}

export function scoreCrop(
  crop: (typeof crops)[number],
  input: { soil: Soil; season: Season; rain: Rain; water: Water },
) {
  if (
    !(crop.season.best as string[]).includes(input.season) &&
    !(crop.season.ok as string[]).includes(input.season)
  )
    return null;
  const factor = (group: { best: string[]; ok: string[] }, value: string) =>
    group.best.includes(value) ? 1 : group.ok.includes(value) ? 0.5 : 0;
  return (
    100 *
    (0.35 * factor(crop.soil, input.soil) +
      0.3 * factor(crop.season, input.season) +
      0.2 * factor(crop.rain, input.rain) +
      0.15 * factor(crop.water, input.water))
  );
}

export function offlineRecommend(input: { soil: Soil; season: Season; rain: Rain; water: Water }) {
  return crops
    .map((crop) => ({ crop, score: scoreCrop(crop, input) }))
    .filter((item): item is { crop: (typeof crops)[number]; score: number } => item.score !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
