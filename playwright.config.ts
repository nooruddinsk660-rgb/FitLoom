import { defineConfig, devices } from "@playwright/test";

const port = 3100; // not 3000, so it never collides with `npm run dev`
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
const executablePath = process.env.PW_CHROMIUM_PATH || undefined; // only for sandboxes that cannot download Playwright's browser

/**
 * Browser smoke tests of the real journey. They need a built app (`npm run build`), a seeded Postgres and the env from .env.example.
 * `ADMIN_EMAILS` must include admin@example.com. Razorpay, Geniffy and Gemini are not required: the tests check the graceful paths.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure", launchOptions: { executablePath } },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : { command: `npm run start -- -p ${port}`, url: baseURL, timeout: 120_000, reuseExistingServer: !process.env.CI },
});
