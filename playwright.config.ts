import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

const baseURL = "http://127.0.0.1:4173";

// Playwright must never send test traffic to the live Master Minds database.
// Vite loads .env files for its web server, while Playwright itself does not;
// inspect the same development-mode values here before starting the browser.
const viteEnv = loadEnv("development", process.cwd(), "VITE_");
const configuredSupabaseUrl =
  process.env.VITE_SUPABASE_URL ?? viteEnv.VITE_SUPABASE_URL ?? "";
const productionProjectRef = "mytbjkchvfybhyqcynnl";

if (configuredSupabaseUrl.includes(`${productionProjectRef}.supabase.co`)) {
  throw new Error(
    "Blocked Playwright startup: VITE_SUPABASE_URL points to the production Master Minds project. " +
      "Run browser tests against the isolated local Supabase instance instead.",
  );
}

export default defineConfig({
  testDir: "./tests/e2e",
  // The signed-in suite shares one local Supabase instance and one Vite server.
  // Keep local runs parallel, but serialize CI so the shared services remain
  // responsive on the GitHub runner.
  fullyParallel: !process.env.CI,
  workers: process.env.CI ? 1 : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
