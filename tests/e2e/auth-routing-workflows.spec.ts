import { expect, test } from "@playwright/test";

const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";

const loginDestinations = [
  { label: "school teacher", username: "ci_teacher", path: "/school/teacher" },
  { label: "school finance", username: "ci_finance", path: "/school/finance" },
  { label: "HR Director", username: "ci_hr_director", path: "/school/admin" },
  { label: "school student", username: "ci_student", path: "/school/student" },
  { label: "Super Admin", username: "ci_super_admin", path: "/super-admin" },
  { label: "Extreme Admin", username: "ci_extreme_admin", path: "/root-control-portal-9xA7" },
] as const;

for (const destination of loginDestinations) {
  test(`username sign-in routes ${destination.label} to its authoritative portal and restores the session`, async ({ page }) => {
    test.setTimeout(60_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "I already have an account", exact: true }).click();
    await page.getByRole("textbox", { name: "Username" }).fill(destination.username);
    await page.getByLabel("Password").fill(testPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await page.waitForURL((url) => url.pathname === destination.path, { timeout: 30_000 });
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => (await page.locator("body").innerText()).trim().length).toBeGreaterThan(40);

    // A successful username login must survive a full page reload and resolve
    // to the same role- and membership-scoped portal.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForURL((url) => url.pathname === destination.path, { timeout: 30_000 });
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 20_000 });
    expect(pageErrors, `Unexpected browser errors for ${destination.label} sign-in`).toEqual([]);
  });
}
