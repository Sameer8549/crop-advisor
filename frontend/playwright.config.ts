import { defineConfig, devices } from "@playwright/test";
const externalServer = process.env.PLAYWRIGHT_EXTERNAL_SERVER === "1";
export default defineConfig({
  testDir: "./e2e",
  outputDir: `./e2e/artifacts/run-${process.pid}`,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  workers: 2,
  fullyParallel: true,
  reporter: [
    ["list"],
    ["json", { outputFile: "e2e/results.json" }],
    ["html", { open: "never", outputFolder: "e2e/report" }],
  ],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:4173",
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Avoid video encoding competing with tablet context teardown.
    video: "off",
  },
  ...(externalServer
    ? {}
    : {
        webServer: [
          {
            command:
              "python -m uvicorn app.main:app --app-dir ../backend --host 127.0.0.1 --port 8001",
            url: "http://127.0.0.1:8001/health",
            env: { RATE_LIMIT_REQUESTS: "1000000", DB_PATH: "./e2e/artifacts/feedback.sqlite3" },
            reuseExistingServer: false,
            timeout: 60_000,
          },
          {
            command: "pnpm build && pnpm preview --host 127.0.0.1 --port 4173",
            url: "http://127.0.0.1:4173",
            env: { LIVE_API_BASE_URL: "http://127.0.0.1:8001" },
            reuseExistingServer: false,
            timeout: 120_000,
          },
        ],
      }),
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
});
