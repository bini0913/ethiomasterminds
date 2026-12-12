import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";

const loginDestinations = [
  { label: "school teacher", username: "ci_teacher", email: "ci-teacher@masterminds.test", path: "/school/teacher" },
  { label: "school finance", username: "ci_finance", email: "ci-finance@masterminds.test", path: "/school/finance" },
  { label: "HR Director", username: "ci_hr_director", email: "ci-hr-director@masterminds.test", path: "/school/admin" },
  { label: "school student", username: "ci_student", email: "ci-student@masterminds.test", path: "/school/student" },
  { label: "Super Admin", username: "ci_super_admin", email: "ci-super-admin@masterminds.test", path: "/super-admin" },
  { label: "Extreme Admin", username: "ci_extreme_admin", email: "ci-extreme-admin@masterminds.test", path: "/root-control-portal-9xA7" },
  { label: "standalone teacher", username: "ci_standalone_teacher", email: "ci-standalone-teacher@masterminds.test", path: "/teacher" },
  { label: "standalone finance", username: "ci_standalone_finance", email: "ci-standalone-finance@masterminds.test", path: "/finance" },
] as const;

for (const destination of loginDestinations) {
  test(`username sign-in routes ${destination.label} to its authoritative portal and restores the session`, async ({ page }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    // Use a real local Supabase Auth session and real profile/membership data.
    // Only the Edge Function HTTP boundary is stubbed because this CI job
    // intentionally excludes the edge-runtime container.
    const authClient = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.signInWithPassword({
      email: destination.email,
      password: testPassword,
    });
    expect(error, `CI fixture sign-in failed for ${destination.email}`).toBeNull();
    expect(data.session).toBeTruthy();

    await page.route("**/functions/v1/username-auth", async (route) => {
      const corsHeaders = {
        "Access-Control-Allow-Origin": "http://127.0.0.1:4173",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      };
      if (route.request().method() === "OPTIONS") {
        await route.fulfill({ status: 204, headers: corsHeaders });
        return;
      }

      const body = route.request().postDataJSON() as { action?: string; username?: string };
      expect(body.action).toBe("login");
      expect(body.username).toBe(destination.username);
      await route.fulfill({
        status: 200,
        headers: corsHeaders,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: data.session!.access_token,
          refresh_token: data.session!.refresh_token,
        }),
      });
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "I already have an account", exact: true }).click();
    await page.getByRole("textbox", { name: "Username" }).fill(destination.username);
    await page.getByLabel("Password").fill(testPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await page.waitForURL((url) => url.pathname === destination.path, { timeout: 30_000 });
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => (await page.locator("body").innerText()).trim().length).toBeGreaterThan(40);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForURL((url) => url.pathname === destination.path, { timeout: 30_000 });
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 20_000 });
    expect(pageErrors, `Unexpected browser errors for ${destination.label} sign-in`).toEqual([]);
  });
}
