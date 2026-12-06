import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

const baseURL = "http://127.0.0.1:4173";

// Browser tests must use the disposable Supabase instance started for CI or
// an explicitly started local Supabase stack. Never allow a hosted project:
// even a non-production project can contain real student data or consume quota.
const viteEnv = loadEnv("development", process.cwd(), "VITE_");
const configuredSupabaseUrl =
  process.env.VITE_SUPABASE_URL ?? viteEnv.VITE_SUPABASE_URL ?? "";

if (!configuredSupabaseUrl) {
  throw new Error(
    "Blocked Playwright startup: VITE_SUPABASE_URL is missing. " +
      "Start local Supabase and export its API URL before running browser tests.",
  );
}

let supabaseHostname = "";
try {
  supabaseHostname = new URL(configuredSupabaseUrl).hostname.toLowerCase();
} catch {
  throw new Error(
    "Blocked Playwright startup: VITE_SUPABASE_URL is not a valid URL. " +
      "Browser tests require the local Supabase API URL.",
  );
}

const localSupabaseHosts = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);

if (!localSupabaseHosts.has(supabaseHostname)) {
  throw new Error(
    `Blocked Playwright startup: Supabase host "${supabaseHostname}" is remote. ` +
      "Browser tests may only use the isolated local Supabase instance; " +
      "never use production or a hosted project for automated QA.",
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
