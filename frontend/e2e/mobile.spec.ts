import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const viewports = [
  [360, 640],
  [375, 667],
  [390, 844],
  [393, 851],
  [412, 915],
  [768, 1024],
  [1280, 800],
  [844, 390],
] as const;
const languages = ["English", "ಕನ್ನಡ", "हिन्दी", "தமிழ்", "తెలుగు", "മലയാളം", "मराठी", "বাংলা"];

async function assertMobileQuality(page: import("@playwright/test").Page, name: string) {
  await page.evaluate(() =>
    Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 2_000))]),
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    )
    .toBe(true);
  const layout = await page.evaluate(() => {
    const textNodes = [
      ...document.querySelectorAll<HTMLElement>("h1,h2,h3,p,button,label,small,strong,span"),
    ];
    const clipped = textNodes
      .filter((node) => {
        const style = getComputedStyle(node);
        const verticallyClipped =
          ["hidden", "clip"].includes(style.overflowY) && node.scrollHeight > node.clientHeight + 2;
        return (
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          (node.scrollWidth > node.clientWidth + 1 || verticallyClipped)
        );
      })
      .slice(0, 20)
      .map((node) => node.textContent?.trim());
    const targets = [
      ...document.querySelectorAll<HTMLElement>("button,a,input,select,[role=button]"),
    ]
      .filter((node) => {
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      })
      .map((node) => ({
        rect: node.getBoundingClientRect().toJSON(),
        label: node.textContent?.trim(),
      }));
    return { clipped, targets, fonts: document.fonts.status };
  });
  expect(layout.clipped, `${name}: clipped text`).toEqual([]);
  expect(layout.fonts, `${name}: fonts did not settle`).toBe("loaded");
  for (const target of layout.targets)
    expect(target.rect.height, `${name}: target ${target.label}`).toBeGreaterThanOrEqual(48);
  const axe = await new AxeBuilder({ page }).analyze();
  const serious = axe.violations.filter(
    (item) => item.impact === "serious" || item.impact === "critical",
  );
  expect(serious, `${name}: axe violations`).toEqual([]);
}

async function reachHome(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForTimeout(1400);
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: /use my location/i }).click();
  await expect(page.locator(".home-screen")).toBeVisible();
}

test.describe("mobile layout matrix", () => {
  for (const [width, height] of viewports) {
    test(`quality ${width}x${height}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await page.waitForTimeout(1400);
      await assertMobileQuality(page, `${testInfo.project.name} ${width}x${height} language`);
      await page.screenshot({
        path: `e2e/screenshots/${testInfo.project.name}-${width}x${height}-language.png`,
        fullPage: true,
      });
      await reachHome(page);
      await assertMobileQuality(page, `${testInfo.project.name} ${width}x${height} home`);
      await page.screenshot({
        path: `e2e/screenshots/${testInfo.project.name}-${width}x${height}-home.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "Find my crop", exact: true }).click();
      await assertMobileQuality(page, `${testInfo.project.name} ${width}x${height} questions`);
      await page.screenshot({
        path: `e2e/screenshots/${testInfo.project.name}-${width}x${height}-questions.png`,
        fullPage: true,
      });
    });
  }

  for (const language of languages) {
    test(`long-script language ${language}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      await page.waitForTimeout(1400);
      const option = page.getByRole("button", { name: new RegExp(language, "i") });
      if (await option.count()) {
        await option.click();
        await assertMobileQuality(page, `language ${language}`);
      }
    });
  }
});
