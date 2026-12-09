import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = new URL("../src/", import.meta.url);
const source = JSON.parse(await readFile(new URL("i18n/en.json", root), "utf8"));
const failures = [];
const sharedTerms = /^(?:Crop Advisor|Open-Meteo|GPS|N|P|K|pH|kg\/ha|[\d\s.,/<>–-]+)$/;
const placeholders = (value) =>
  [...value.matchAll(/\{+\s*([\w.]+)\s*\}+/g)]
    .map((match) => match[1])
    .sort()
    .join(",");

function compare(expected, actual, key) {
  if (typeof expected === "string") {
    if (typeof actual !== "string" || !actual.trim()) failures.push(key + " missing or empty");
    else if (placeholders(actual) !== placeholders(expected))
      failures.push(key + " placeholder mismatch");
    else if (actual === expected && /[A-Za-z]{2}/.test(actual) && !sharedTerms.test(actual))
      failures.push(key + " repeats English");
    return;
  }
  if (expected && typeof expected === "object") {
    if (
      !actual ||
      typeof actual !== "object" ||
      Array.isArray(actual) !== Array.isArray(expected)
    ) {
      failures.push(key + " missing or wrong type");
      return;
    }
    for (const name of Object.keys(expected))
      compare(expected[name], actual[name], key + "." + name);
    for (const name of Object.keys(actual))
      if (!Object.hasOwn(expected, name)) failures.push(key + "." + name + " extra key");
    return;
  }
  if (typeof actual !== typeof expected) failures.push(key + " missing or wrong type");
}

async function scan(url, relative = "") {
  for (const entry of await readdir(url, { withFileTypes: true })) {
    const name = path.posix.join(relative, entry.name);
    if (entry.isDirectory()) await scan(new URL(entry.name + "/", url), name);
    else if (entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")) {
      const content = await readFile(new URL(entry.name, url), "utf8");
      const pattern =
        /(?:>([\s\n]*[A-Za-z][A-Za-z\s,.'’!?-]*[A-Za-z.!?])\s*<|\b(?:aria-label|placeholder|title|label|detail|alt)="([^"]+)")/g;
      for (const match of content.matchAll(pattern)) {
        const copy = (match[1] ?? match[2]).trim();
        if (copy !== "Promise" && /[A-Za-z]{2}/.test(copy) && !sharedTerms.test(copy)) {
          const line = content.slice(0, match.index).split("\n").length;
          failures.push(name + ":" + line + " hardcoded UI text: " + copy.replace(/\s+/g, " "));
        }
      }
    }
  }
}

for (const locale of ["kn", "hi", "ta", "te"]) {
  compare(
    source,
    JSON.parse(await readFile(new URL("i18n/" + locale + ".json", root), "utf8")),
    locale,
  );
}
await scan(root);
for (const failure of failures) console.error(failure);
console.log(failures.length + " localization findings");
process.exitCode = failures.length ? 1 : 0;
