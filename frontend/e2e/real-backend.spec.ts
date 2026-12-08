import { expect, test } from "@playwright/test";
test("real backend recommendation and saved result", async ({ page }) => {
  await page.route(/\/(voice|soil-card|outlook)(\/|\?|$)/, (route) =>
    route.abort("blockedbyclient"),
  );
  await page.goto("/");
  await expect(page.locator(".language-tile")).toHaveCount(5);
  await page.getByRole("button", { name: "English English", exact: true }).click();
  await page.getByRole("button", { name: "Enter location manually", exact: true }).click();
  await page.locator(".manual-place input").nth(1).fill("Mysuru");
  await page.getByRole("button", { name: "Use this location", exact: true }).click();
  await expect(page.locator(".field-greeting h1")).toHaveText("Mysuru");
  await expect(page.locator(".rain-strip")).toContainText("Rainfall outlook unavailable");
  await page.getByRole("button", { name: "Find my crop", exact: true }).click();
  const answers = [/Black \/ Regur/, /Kharif/, /Medium/, /Rainfed only/];
  for (let step = 0; step < 4; step++) {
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
  });
  const body = await response.json();
  expect(body.rules_version).toBeTruthy();
  expect(body.results.length).toBeGreaterThan(0);
  await expect(page.locator(".crop-title h1")).toHaveText(body.results[0].name);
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
