import catalog from "../src/i18n/languages.json" with { type: "json" };
const requiredLanguages = ["en-IN", "kn-IN", "hi-IN", "ta-IN", "te-IN", "ml-IN", "mr-IN", "bn-IN"];
const languages = catalog.filter((language) => requiredLanguages.includes(language.code));
if (languages.length !== requiredLanguages.length)
  throw new Error("Required matrix language missing");
export const viewports = [
  [360, 640],
  [375, 667],
  [390, 844],
  [393, 851],
  [412, 915],
  [768, 1024],
  [1280, 800],
  [844, 390],
] as const;
export const textSizes = [1, 2, 3] as const;
export const contrasts = [false, true] as const;
export { languages };
export const screens = [
  "language",
  "location",
  "home",
  "settings",
  "how-it-works",
  "system-states",
  "scan",
  "soil-review",
  "fields-empty",
  "fields-saved",
  "check-in",
  "thanks",
  "soil",
  "soil-help",
  "season",
  "rain",
  "water",
  "review",
  "results",
  "compare",
  "share",
  "why",
] as const;
export const casesPerBrowser =
  viewports.length * languages.length * textSizes.length * contrasts.length;
