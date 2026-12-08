import { expect, test } from "@playwright/test";

test("farmer controls microphone duration and can recover from denial", async ({ page }) => {
  await page.addInitScript(() => {
    let first = true;
    navigator.mediaDevices.getUserMedia = async () => {
      if (first) {
        first = false;
        throw new DOMException("Denied", "NotAllowedError");
      }
      const audio = new AudioContext();
      const output = audio.createMediaStreamDestination();
      const tone = audio.createOscillator();
      tone.connect(output);
      tone.start();
      return output.stream;
    };
  });
  await page.route("**/voice/transcribe", (route) =>
    route.fulfill({
      json: {
        transcript: "black",
        matched: { field: "soil", value: "black" },
        provider: "fixture",
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "English English" }).click();
  await page.getByRole("button", { name: "Enter location manually" }).click();
  await page.getByRole("button", { name: "Use this location" }).click();
  await page.getByRole("button", { name: "Find my crop", exact: true }).click();
  const mic = page.getByRole("button", { name: "Answer by voice" });
  await mic.click();
  await expect(page.locator(".mic-denied")).toBeVisible();
  await mic.click();
  await expect(mic).toHaveAttribute("aria-pressed", "true");
  // The former fixed 1.8-second recording would have completed by now.
  await page.waitForTimeout(2100);
  await expect(mic).toHaveAttribute("aria-pressed", "true");
  await mic.click();
  await expect(page.getByRole("button", { name: /Black \/ Regur/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
