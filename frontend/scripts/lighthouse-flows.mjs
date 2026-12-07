import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { startFlow } from "lighthouse";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const lighthouseRequire = createRequire(require.resolve("lighthouse"));
const puppeteer = lighthouseRequire("puppeteer-core");
const output = fileURLToPath(new URL("../../docs/lighthouse/", import.meta.url));
const thresholds = { performance: 0.9, accessibility: 0.9, "best-practices": 0.9, seo: 0.9 };
const summary = { status: "running", thresholds, steps: [], pwa: null, blockers: [] };
let browser;
let flow;

async function save(name, value) {
  await writeFile(
    path.join(output, name),
    JSON.stringify(
      value,
      (_key, item) =>
        typeof item === "string" && item.startsWith("data:image/") ? "[screenshot omitted]" : item,
      2,
    ) + "\n",
  );
}

function browserPath() {
  if (process.env.CHROME_PATH) {
    if (!existsSync(process.env.CHROME_PATH)) throw new Error("CHROME_PATH does not exist");
    return process.env.CHROME_PATH;
  }
  const candidates = [
    process.platform === "win32" && "C:/Program Files/Google/Chrome/Application/chrome.exe",
    process.platform === "win32" && "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    process.platform === "darwin" && "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    process.platform === "linux" && "/usr/bin/google-chrome",
    chromium.executablePath(),
    // Playwright can resolve an isolated sandbox cache while the installed bundle is in LOCALAPPDATA.
    process.platform === "win32" &&
      path.join(
        process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData/Local"),
        "ms-playwright",
        path.basename(path.dirname(path.dirname(chromium.executablePath()))),
        "chrome-win64/chrome.exe",
      ),
  ];
  const executable = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!executable)
    throw new Error(
      "No Chrome or bundled Playwright Chromium found; set CHROME_PATH to an existing executable",
    );
  return executable;
}

async function click(page, selector) {
  await page.waitForSelector(selector, { visible: true });
  await page.click(selector);
}

async function screen(page, selector) {
  console.log(`Waiting for ${selector}`);
  await page.waitForSelector(selector, { visible: true });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 500));
  });
}

async function home(page) {
  await click(
    page,
    '::-p-xpath(//button[contains(@class,"language-tile")][span[text()="English"]])',
  );
  // Assert the chosen tile was English rather than silently auditing another locale.
  await page.waitForFunction(() =>
    document.querySelector(".manual-button")?.textContent?.includes("Enter location manually"),
  );
  await click(page, ".manual-button");
  await click(page, ".bottom-sheet .primary-button");
  await screen(page, ".home-screen");
}

async function pwaChecks(page) {
  const cdp = await page.createCDPSession();
  try {
    await cdp.send("Page.enable");
    const manifest = await cdp.send("Page.getAppManifest");
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    const state = await page.evaluate(async () => {
      const registration =
        "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
      return {
        secureContext: isSecureContext,
        serviceWorkerActive: Boolean(registration?.active),
        serviceWorkerControlled: Boolean(navigator.serviceWorker?.controller),
      };
    });
    const parsed = manifest.data ? JSON.parse(manifest.data) : null;
    const icons = [];
    for (const size of [192, 512]) {
      const icon = parsed?.icons?.find((item) =>
        item.sizes?.split(/\s+/).includes(`${size}x${size}`),
      );
      let valid = false;
      if (icon)
        valid = await page.evaluate(async (src) => {
          try {
            const image = new Image();
            image.src = src;
            await image.decode();
            return image.naturalWidth > 0;
          } catch {
            return false;
          }
        }, new URL(icon.src, manifest.url).href);
      icons.push({ size, valid });
    }
    return {
      ...state,
      manifestUrl: manifest.url,
      manifestErrors: manifest.errors,
      installabilityErrors,
      icons,
      pass:
        state.secureContext &&
        state.serviceWorkerActive &&
        state.serviceWorkerControlled &&
        Boolean(parsed?.name || parsed?.short_name) &&
        Boolean(parsed?.start_url) &&
        ["standalone", "fullscreen", "minimal-ui"].includes(parsed?.display) &&
        !manifest.errors.some((item) => item.critical) &&
        installabilityErrors.length === 0 &&
        icons.every((item) => item.valid),
      note: "Chromium installability diagnostics and manifest/service-worker checks; no synthetic Lighthouse PWA score.",
    };
  } finally {
    await cdp.detach();
  }
}

try {
  await mkdir(output, { recursive: true });
  const url = new URL(process.env.PREVIEW_URL || "http://127.0.0.1:4173/");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new Error("PREVIEW_URL must be an HTTP(S) URL without credentials");
  summary.previewUrl = url.href;
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) }).catch((error) => {
    throw new Error(`Preview unavailable at ${url.origin}: ${error.message}`);
  });
  if (!response.ok) throw new Error(`Preview returned HTTP ${response.status}`);
  browser = await puppeteer.launch({ executablePath: browserPath(), headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  // This flow never uses geolocation, voice, image extraction, weather or other provider endpoints.
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    const target = new URL(request.url());
    const providerRoute = /\/(voice|soil-card|outlook)(\/|\?|$)/.test(target.pathname);
    if (
      providerRoute ||
      (["http:", "https:"].includes(target.protocol) && target.origin !== url.origin)
    ) {
      void request.abort();
    } else void request.continue();
  });
  flow = await startFlow(page, {
    name: "Crop Advisor real mobile screen flow",
    flags: {
      formFactor: "mobile",
      throttlingMethod: "devtools",
      disableStorageReset: true,
    },
  });
  await flow.navigate(url.href, { name: "Cold startup navigation (not home)" });
  await home(page);
  await flow.snapshot({ name: "Home snapshot" });
  try {
    summary.pwa = await pwaChecks(page);
  } catch (error) {
    summary.blockers.push(`PWA diagnostics failed: ${error.message}`);
  }
  await flow.startTimespan({ name: "Home to question interaction" });
  await click(page, ".find-crop-button");
  await screen(page, ".question-screen");
  await flow.endTimespan();
  await flow.snapshot({ name: "Question snapshot" });
  await flow.startTimespan({ name: "Questionnaire to real backend results" });
  for (let step = 0; step < 4; step++) {
    await page.waitForSelector(`.options-${step}`);
    await click(page, `.options-${step} .question-option:first-child`);
    await click(page, ".question-primary .primary-button");
  }
  await screen(page, ".answer-review-screen");
  const recommendation = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/recommend") &&
      response.request().method() === "POST",
  );
  await click(page, ".review-primary .primary-button");
  const backend = await recommendation.catch(() => {
    throw new Error("No real backend /recommend response; offline UI results do not qualify");
  });
  if (!backend.ok())
    throw new Error(
      `Real backend /recommend returned HTTP ${backend.status()}; offline fallback rejected`,
    );
  const payload = await backend.json().catch(() => {
    throw new Error("/recommend did not return JSON (check preview API proxy)");
  });
  if (!Array.isArray(payload.results) || !payload.results.length)
    throw new Error("/recommend returned no crop results");
  summary.recommendation = {
    status: backend.status(),
    count: payload.results.length,
    rulesVersion: payload.rules_version,
  };
  await screen(page, ".results-screen");
  await flow.endTimespan();
  await flow.snapshot({ name: "Results snapshot (real backend)" });
  // Results has no home control; reload and use normal onboarding to reach settings.
  await flow.navigate(url.href, { name: "Return via normal startup navigation" });
  await home(page);
  await flow.startTimespan({ name: "Home to settings interaction" });
  await click(page, 'button[aria-label="Settings"]');
  await screen(page, ".settings-screen");
  await flow.endTimespan();
  await flow.snapshot({ name: "Settings snapshot" });
} catch (error) {
  summary.blockers.push(error.message);
  console.error(error.stack);
} finally {
  if (flow) {
    // Preserve completed steps even when the backend or a later screen fails.
    flow.dispose();
    try {
      const result = await flow.createFlowResult();
      await save("flow.json", result);
      for (const [index, step] of result.steps.entries()) {
        const lhr = step.lhr;
        await save(`step-${String(index + 1).padStart(2, "0")}.json`, lhr);
        const scores = Object.fromEntries(
          Object.entries(lhr.categories)
            .filter(([id]) => Object.hasOwn(thresholds, id))
            .map(([id, category]) => [
              id,
              id === "performance" && lhr.gatherMode === "snapshot" ? null : category.score,
            ]),
        );
        const failedAudits = Object.values(lhr.audits)
          .filter((audit) => typeof audit.score === "number" && audit.score < 1)
          .map((audit) => ({
            id: audit.id,
            title: audit.title,
            score: audit.score,
            displayValue: audit.displayValue,
            nodes: Array.isArray(audit.details?.items)
              ? audit.details.items.flatMap((item) => (item.node ? [item.node] : []))
              : undefined,
          }));
        summary.steps.push({ name: step.name, mode: lhr.gatherMode, scores, failedAudits });
        console.log(`${step.name}: ${JSON.stringify(scores)}`);
        if (lhr.runtimeError) summary.blockers.push(`${step.name}: ${lhr.runtimeError.message}`);
        for (const [id, score] of Object.entries(scores)) {
          const threshold = thresholds[id] ?? 0.9;
          if (score !== null && score < threshold)
            summary.blockers.push(`${step.name}: ${id} ${score} < ${threshold}`);
        }
      }
      for (const name of [
        "Home snapshot",
        "Question snapshot",
        "Results snapshot (real backend)",
        "Settings snapshot",
      ]) {
        const step = summary.steps.find((step) => step.name === name);
        if (!step || typeof step.scores.accessibility !== "number")
          summary.blockers.push(`Missing scored ${name}`);
      }
      if (!summary.steps.some((step) => typeof step.scores.performance === "number"))
        summary.blockers.push("Missing navigation performance score");
    } catch (error) {
      summary.blockers.push(`Report generation failed: ${error.message}`);
    }
  }
  if (!summary.pwa?.pass) summary.blockers.push("PWA install checks failed or were not reached");
  if (browser) await browser.close();
  summary.status = summary.blockers.length ? "fail" : "pass";
  await save("summary.json", summary);
  console.log(`PWA install checks: ${JSON.stringify(summary.pwa)}`);
  console.log(
    `VERDICT: ${summary.status === "pass" ? "PASS" : `FAIL -- ${summary.blockers.join("; ")}`}`,
  );
  if (summary.status !== "pass") process.exitCode = 1;
}
