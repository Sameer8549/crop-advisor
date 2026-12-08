import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { languages, viewports, textSizes, contrasts } from "./matrix";
import en from "../src/i18n/en.json" with { type: "json" };
import hi from "../src/i18n/hi.json" with { type: "json" };
import kn from "../src/i18n/kn.json" with { type: "json" };
import ta from "../src/i18n/ta.json" with { type: "json" };
import te from "../src/i18n/te.json" with { type: "json" };
import { mkdir } from "node:fs/promises";
import path from "node:path";

async function quality(page: Page, name: string) {
  await page.evaluate(() =>
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 5000))]),
  );
  expect.soft(await page.evaluate(() => document.fonts.status), `${name}: fonts`).toBe("loaded");
  const layout = await page.evaluate(() => {
    const visible = (n: HTMLElement) =>
      n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden";
    return {
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      clipped: [
        ...document.querySelectorAll<HTMLElement>("h1,h2,h3,p,button,label,small,strong,span"),
      ]
        .filter(visible)
        .filter((n) =>
          [...n.childNodes].some(
            (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
          ),
        )
        .filter(
          (n) =>
            n.clientWidth > 0 &&
            (n.scrollWidth > n.clientWidth + 2 ||
              (["hidden", "clip"].includes(getComputedStyle(n).overflowY) &&
                n.scrollHeight > n.clientHeight + 2) ||
              (() => {
                const rect = n.getBoundingClientRect();
                for (let parent = n.parentElement; parent; parent = parent.parentElement) {
                  const style = getComputedStyle(parent);
                  // Content beyond a scrollport is reachable, not clipped away.
                  if (["auto", "scroll"].includes(style.overflowY)) break;
                  const bounds = parent.getBoundingClientRect();
                  if (
                    ["hidden", "clip"].includes(style.overflowY) &&
                    (rect.top < bounds.top - 2 || rect.bottom > bounds.bottom + 2)
                  )
                    return true;
                }
                return false;
              })()),
        )
        .map((n) => n.textContent?.trim()),
      small: [...document.querySelectorAll<HTMLElement>("button,a,input,select,[role=button]")]
        .filter(visible)
        .filter(
          (n) => n.getBoundingClientRect().height < 48 || n.getBoundingClientRect().width < 48,
        )
        .map((n) => n.getAttribute("aria-label") || n.textContent?.trim()),
    };
  });
  expect.soft(layout.overflow, `${name}: overflow`).toBe(false);
  expect.soft(layout.clipped, `${name}: clipping`).toEqual([]);
  expect.soft(layout.small, `${name}: 48px targets`).toEqual([]);
  const axe = await new AxeBuilder({ page }).analyze();
  expect
    .soft(
      axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical"),
      `${name}: axe`,
    )
    .toEqual([]);
}
for (const [width, height] of viewports)
  for (const language of languages)
    for (const size of textSizes)
      for (const contrast of contrasts) {
        test(`matrix ${width}x${height} ${language.code} text-${size} contrast-${contrast}`, async ({
          page,
        }, info) => {
          // Each journey audits and captures all 22 screens.
          test.slow();
          const visited: string[] = [];
          const check = async (name: string, selector: string) =>
            test.step(name, async () => {
              await expect(page.locator(selector)).toBeVisible();
              visited.push(name);
              await quality(page, name);
              const directory = path.join(
                "e2e",
                "screenshots",
                info.project.name,
                `${width}x${height}-${language.code}-text-${size}-contrast-${contrast}`,
              );
              await mkdir(directory, { recursive: true });
              await page.screenshot({ path: path.join(directory, `${name}.png`), fullPage: true });
            });
          const button = (name: string) => page.getByRole("button", { name, exact: true });
          const back = () => button("Back").click();
          const translations = { "hi-IN": hi, "kn-IN": kn, "ta-IN": ta, "te-IN": te };
          const translation = translations[language.code as keyof typeof translations] ?? en;
          const c = translation.copy;
          const choose = () =>
            page
              .getByRole("button", {
                name: `${language.name_native} ${language.name_en}`,
                exact: true,
              })
              .click();
          const manual = async () => {
            await button(c.enterManually).click();
            await button(c.saveLocation).click();
          };
          await page.route(/\/(voice|soil-card|outlook)(\/|\?|$)/, (route) =>
            route.abort("blockedbyclient"),
          );
          await page.setViewportSize({ width, height });
          try {
            await page.goto("/");
            await expect(page.locator(".language-screen")).toBeVisible();
            await choose();
            await expect(page.locator(".location-screen")).toBeVisible();
            await manual();
            await button("Settings").click();
            await button(`Text size ${size}`).click();
            if (contrast) await page.getByRole("button", { name: /High-contrast mode/ }).click();
            await expect(page.locator("main")).toHaveClass(new RegExp(`text-size-${size - 1}`));
            if (contrast) await expect(page.locator("main")).toHaveClass(/high-contrast/);
            await check("settings", ".settings-screen");
            await page.getByRole("button", { name: /How suggestions work/ }).click();
            await check("how-it-works", ".how-screen");
            await back();
            await page.getByRole("button", { name: /Connection and permissions/ }).click();
            await check("system-states", ".states-screen");
            await back();
            await page.locator(".settings-link").filter({ hasText: "Language" }).click();
            await check("language", ".language-screen");
            await choose();
            await check("location", ".location-screen");
            await manual();
            await check("home", ".home-screen");
            await page.getByRole("button", { name: new RegExp(c.scanCard) }).click();
            await check("scan", ".scan-screen");
            await button("Enter values manually").click();
            await check("soil-review", ".soil-review-screen");
            await button("Looks right").click();
            await page.getByRole("button", { name: new RegExp(c.myFields) }).click();
            await check("fields-empty", ".fields-empty");
            await back();
            await button(c.findCrop).click();
            await check("soil", ".question-screen");
            await page.getByRole("button", { name: /Not sure\?/ }).click();
            await check("soil-help", ".soil-test-sheet");
            await button("Close").click();
            const answers = [/Black \/ Regur/, /Kharif/, /Medium/, /Rainfed only/];
            for (let step = 0; step < 4; step++) {
              if (step > 0)
                await check(["soil", "season", "rain", "water"][step], ".question-screen");
              await page
                .locator(".question-options")
                .getByRole("button", { name: answers[step] })
                .click();
              await button(
                step === 3 ? translation.questions.review : translation.questions.continue,
              ).click();
            }
            await check("review", ".answer-review-screen");
            const responsePromise = page.waitForResponse(
              (r) => new URL(r.url()).pathname === "/recommend" && r.request().method() === "POST",
            );
            await button("Show my crops").click();
            const response = await responsePromise;
            expect(
              response.status(),
              "real backend success required; offline fallback is not acceptance",
            ).toBe(200);
            expect(response.request().postDataJSON()).toMatchObject({
              soil: "black",
              season: "kharif",
              rain: "medium",
              water: "rainfed",
              lang: language.code,
            });
            const body = await response.json();
            expect(body.rules_version).toBeTruthy();
            expect(body.results.length).toBeGreaterThan(0);
            await check("results", ".results-screen");
            await expect(page.locator(".crop-title h1")).toHaveText(body.results[0].name);
            await button("Compare all 3").click();
            await check("compare", ".compare-sheet");
            await button("Close").click();
            await button("Share result").click();
            await check("share", ".share-sheet");
            await button("Close").click();
            await page.getByRole("button", { name: /Why this crop/ }).click();
            await check("why", ".why-sheet.is-open");
            await page.getByRole("button", { name: /Why this crop/ }).click();
            await button("Save result").click();
            await page.reload();
            await choose();
            await manual();
            await page.getByRole("button", { name: new RegExp(c.myFields) }).click();
            await check("fields-saved", ".saved-field-card");
            await expect(page.locator(".saved-field-card")).toContainText(body.results[0].name);
            await page.getByRole("button", { name: /Season check-in/ }).click();
            await check("check-in", ".check-in-screen");
            await page.getByRole("button", { name: /Great I would grow it again/ }).click();
            const feedback = page.waitForResponse(
              (r) => new URL(r.url()).pathname === "/feedback" && r.request().method() === "POST",
            );
            await button("Save").click();
            expect((await feedback).status()).toBe(200);
            await check("thanks", ".thanks-screen");
          } finally {
            await info.attach("visited-screens", {
              body: JSON.stringify({ visited }),
              contentType: "application/json",
            });
          }
        });
      }
