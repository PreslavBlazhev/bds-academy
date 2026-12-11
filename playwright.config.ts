import { defineConfig, devices } from "@playwright/test";

// E2E тестовете стартират СОБСТВЕН сървър на порт 3100 с изолирана база (scripts/e2e-server.mjs).
const port = process.env.E2E_PORT ?? "3100";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`, locale: "bg-BG", timezoneId: "Europe/Sofia", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /responsive\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /responsive\.spec\.ts/ },
  ],
  webServer: { command: "node scripts/e2e-server.mjs", url: `http://localhost:${port}`, timeout: 300_000, reuseExistingServer: false, stdout: "ignore", stderr: "pipe" },
});
