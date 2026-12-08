import { expect, test } from "@playwright/test";
test("real backend recommendation and saved result", async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: info.outputPath(name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  await page.route(/\/(voice|soil-card|outlook)(\/|\?|$)/, (route) =>
    route.abort("blockedbyclient"),
  );
  await page.goto("/");
  await expect(page.locator(".language-tile")).toHaveCount(5);
  await capture("languages");
  await page.getByRole("button", { name: "English English", exact: true }).click();
  await page.getByRole("button", { name: "Enter location manually", exact: true }).click();
  await page.locator(".manual-place input").nth(1).fill("Mysuru");
  await page.getByRole("button", { name: "Use this location", exact: true }).click();
  await expect(page.locator(".field-greeting h1")).toHaveText("Mysuru");
  await expect(page.locator(".rain-strip")).toContainText("Rainfall outlook unavailable");
  await capture("home");
  await page.getByRole("button", { name: /Scan Soil Health Card/i }).click();
  await page.getByRole("button", { name: "Enter values manually" }).click();
  for (const [label, value] of Object.entries({ pH: "7", N: "30", P: "20", K: "15" }))
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  await capture("soil-review");
  await page.getByRole("button", { name: "Looks right" }).click();
  await page.getByRole("button", { name: "Find my crop", exact: true }).click();
  const answers = [/Black \/ Regur/, /Kharif/, /Medium/, /Rainfed only/];
  for (let step = 0; step < 4; step++) {
    await capture("question-" + (step + 1));
    await page.locator(".question-options").getByRole("button", { name: answers[step] }).click();
    await page
      .getByRole("button", { name: step === 3 ? "Review answers" : "Continue", exact: true })
      .click();
  }
  await expect(page.locator(".answer-review-screen")).toBeVisible();
  const pending = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/recommend" && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Show my crops", exact: true }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  expect(response.request().postDataJSON()).toMatchObject({
    soil: "black",
    season: "kharif",
    rain: "medium",
    water: "rainfed",
    lang: "en-IN",
    soil_card: { n: 30, p: 20, k: 15, ph: 7 },
  });
  const body = await response.json();
  expect(body.rules_version).toBeTruthy();
  expect(body.results.length).toBeGreaterThan(0);
  await expect(page.locator(".crop-title h1")).toHaveText(body.results[0].name);
  const title = await page.locator(".crop-title").boundingBox();
  const details = await page.locator(".poster-info").boundingBox();
  expect(title && details && title.y + title.height <= details.y).toBe(true);
  await capture("results");
  await page.getByRole("button", { name: "Save result", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("crop-advisor-fields") || "[]").length),
    )
    .toBe(1);
  await page.reload();
  await page.getByRole("button", { name: "English English", exact: true }).click();
  await page.getByRole("button", { name: "Enter location manually", exact: true }).click();
  await page.getByRole("button", { name: "Use this location", exact: true }).click();
  await page.getByRole("button", { name: /My fields/ }).click();
  await expect(page.locator(".saved-field-card")).toContainText(body.results[0].name);
});
