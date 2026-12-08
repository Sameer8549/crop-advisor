import { expect, test } from "@playwright/test";

test.use({
  geolocation: { latitude: 12.97, longitude: 77.59 },
  permissions: ["geolocation"],
  serviceWorkers: "block",
});

test("GPS coordinates request separate seasonal and seven-day weather", async ({ page }) => {
  await page.route("**/outlook?*", async (route) => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("lat")).toBe("12.97");
    expect(query.get("lon")).toBe("77.59");
    await route.fulfill({ json: { band: "medium" } });
  });
  let requests = 0;
  await page.route("**/forecast?*", async (route) => {
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("lat")).toBe("12.97");
    expect(query.get("lon")).toBe("77.59");
    if (++requests === 1) return route.fulfill({ status: 503 });
    await route.fulfill({
      json: {
        timezone: "Asia/Kolkata",
        source: "https://open-meteo.com/",
        days: Array.from({ length: 7 }, (_, index) => ({
          date: `2026-12-${10 + index}`,
          precipitation_mm: 0,
          label: "dry",
        })),
      },
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "English English", exact: true }).click();
  await page.locator(".location-button").click();
  await expect(page.locator(".field-greeting h1")).toHaveText("GPS location");
  await expect(page.locator(".rain-strip")).toContainText(/medium/i);
  const forecast = page.getByRole("region", { name: "Seven-day precipitation forecast" });
  await forecast.getByRole("button", { name: "Retry forecast" }).click();
  await expect(forecast.getByRole("listitem")).toHaveCount(7);
});
