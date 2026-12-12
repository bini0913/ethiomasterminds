import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD;
const schoolId = "20000000-0000-4000-8000-000000000001";

test.describe.configure({ mode: "serial" });
test.skip(!supabaseUrl || !supabaseKey || !testPassword, "Requires isolated local Supabase CI.");

async function signIn(email: string) {
  const client = createClient(supabaseUrl!, supabaseKey!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password: testPassword! });
  if (error || !data.session) throw new Error(`Parent CI sign-in failed: ${error?.message ?? "No session"}`);
  return client;
}

async function authenticatePage(page: Page) {
  const client = await signIn("ci-parent@masterminds.test");
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error("Parent CI session missing.");
  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)), {
    key: storageKey, value: data.session,
  });
}

async function navigate(page: Page, label: string, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: label, exact: true }).click();
}

test("School Parent Portal covers linked-child workspaces responsively", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "This test exercises three viewport sizes in one desktop run.");
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const diagnosticClient = await signIn("ci-parent@masterminds.test");
  const { data: diagnosticLinks, error: diagnosticLinksError } = await diagnosticClient
    .from("school_parent_student_links").select("student_membership_id,status")
    .eq("school_id", schoolId).eq("parent_membership_id", "70000000-0000-4000-8000-000000000006").eq("status", "active");
  const diagnosticIds = (diagnosticLinks ?? []).map((link: any) => link.student_membership_id);
  const { data: diagnosticChildren, error: diagnosticChildrenError } = diagnosticIds.length
    ? await diagnosticClient.from("school_memberships").select("id,user_id,school_role,status,school_username").in("id", diagnosticIds)
    : { data: [], error: null };
  const { data: diagnosticProfiles, error: diagnosticProfilesError } = diagnosticIds.length
    ? await diagnosticClient.from("profiles").select("id,name,username").in("id", (diagnosticChildren ?? []).map((child: any) => child.user_id))
    : { data: [], error: null };
  console.log("School Parent linked-child diagnostics", JSON.stringify({
    diagnosticLinksError, diagnosticLinks, diagnosticChildrenError, diagnosticChildren,
    diagnosticProfilesError, diagnosticProfiles,
  }));
  await authenticatePage(page);

  // A failed optional workspace must not prevent a parent from seeing their linked child.
  await page.route("**/rest/v1/school_conversations**", async (route) => {
    // Keep an optional workspace request pending while the child name is checked.
    await new Promise((resolve) => setTimeout(resolve, 6_000));
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ code: "CI_OPTIONAL_QUERY_FAILURE", message: "Simulated conversations outage" }),
    });
  });

  const viewports = [
    { width: 1440, height: 1000, mobile: false },
    { width: 768, height: 1024, mobile: true },
    { width: 390, height: 844, mobile: true },
  ];
  const workspaces = [
    ["My Children", /My children/i],
    ["Academic Results", /Academic results/i],
    ["Attendance", /Attendance history/i],
    ["Behavior Reports", /Behavior reports/i],
    ["Homework", /Homework/i],
    ["School Fees", /School fees & payments/i],
    ["Messages", /Messages with school staff/i],
    ["Notifications", /School notifications/i],
  ] as const;

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/school/parent", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Parent overview/i })).toBeVisible({ timeout: 30_000 });
    const linkedChildPicker = page.getByLabel("Viewing child");
    await expect(linkedChildPicker).toBeVisible({ timeout: 4_000 });
    await expect(linkedChildPicker).toHaveValue("70000000-0000-4000-8000-000000000001");
    await expect(linkedChildPicker.locator("option").filter({ hasText: /CI Student|ci_student/ })).toHaveCount(1);
    await expect(page.getByText("CI Student", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    for (const [label, heading] of workspaces) {
      await navigate(page, label, viewport.mobile);
      await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
      if (label === "School Fees") {
        await expect(page.getByText("CI-2026-0001", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
        await expect(page.getByRole("button", { name: "Print receipt" }).first()).toBeVisible();
        await expect(page.getByRole("row").filter({ hasText: /reversed/i })).toBeVisible();
      }
      if (label === "Messages") {
        const contacts = page.getByLabel("Teacher or School Admin");
        // The contact list is subject-scoped, so a teacher assigned to multiple
        // subjects can legitimately appear more than once.
        await expect(contacts.locator("option").filter({ hasText: "CI Teacher" }).first()).toBeAttached();
      }
      if (label === "Notifications") {
        await expect(page.getByText("School fee invoice published").first()).toBeVisible();
      }
    }
  }
  expect(errors).toEqual([]);
});

test("Parent can print a reversed receipt and message an assigned teacher", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "Popup and message workflow runs once on desktop.");
  test.setTimeout(90_000);
  await authenticatePage(page);
  await page.goto("/school/parent", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Parent overview/i })).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "School Fees", exact: true }).click();
  const reversedRow = page.getByRole("row").filter({ hasText: /reversed/i });
  await expect(reversedRow).toBeVisible();
  const popupPromise = page.waitForEvent("popup");
  await reversedRow.getByRole("button", { name: "Print receipt" }).click();
  const popup = await popupPromise;
  await expect(popup.locator("body")).toContainText("School payment receipt");
  await expect(popup.locator("body")).toContainText("NOT VALID AS PROOF OF A COMPLETED PAYMENT");

  await page.getByRole("button", { name: "Messages", exact: true }).click();
  const contact = page.getByLabel("Teacher or School Admin");
  const teacherOptions = contact.locator("option").filter({ hasText: "CI Teacher" });
  await expect(teacherOptions.first()).toBeAttached();
  // The RPC returns one contact row per assigned subject; the same teacher can
  // therefore appear more than once. Select a real returned membership value.
  const teacherMembershipId = await teacherOptions.first().getAttribute("value");
  expect(teacherMembershipId).toBeTruthy();
  await contact.selectOption(teacherMembershipId!);
  await page.getByRole("button", { name: "Start conversation" }).click();
  const composer = page.getByPlaceholder("Write a message…");
  await expect(composer).toBeVisible();
  await composer.fill("Parent portal CI message");
  await page.locator("form").last().getByRole("button").click();
  await expect(page.getByText("Parent portal CI message")).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  const markReadButtons = page.getByRole("button", { name: "Mark read" });
  const unreadBefore = await markReadButtons.count();
  expect(unreadBefore).toBeGreaterThan(0);
  await markReadButtons.first().click();
  await expect(markReadButtons).toHaveCount(unreadBefore - 1);
});

test("Revoking a school parent-child link removes access to child records and notifications", async ({ page }, testInfo) => {
  void page;
  test.skip(testInfo.project.name === "mobile-chromium", "This test temporarily changes the isolated CI link and runs once.");
  const parent = await signIn("ci-parent@masterminds.test");
  const manager = await signIn("ci-manager@masterminds.test");

  const { data: notifications, error: notificationError } = await parent
    .from("school_parent_notifications").select("id").eq("school_id", schoolId);
  expect(notificationError).toBeNull();
  expect((notifications ?? []).length).toBeGreaterThan(0);

  const { data: link, error: linkError } = await manager
    .from("school_parent_student_links")
    .select("id,status")
    .eq("school_id", schoolId)
    .eq("parent_membership_id", "70000000-0000-4000-8000-000000000006")
    .eq("student_membership_id", "70000000-0000-4000-8000-000000000001")
    .single();
  expect(linkError).toBeNull();
  expect(link?.status).toBe("active");

  try {
    const { error: revokeError } = await manager
      .from("school_parent_student_links")
      .update({ status: "deactivated", ended_at: new Date().toISOString() })
      .eq("id", link!.id);
    expect(revokeError).toBeNull();

    const { data: hiddenNotifications, error: hiddenNotificationsError } = await parent
      .from("school_parent_notifications").select("id").eq("school_id", schoolId);
    expect(hiddenNotificationsError).toBeNull();
    expect(hiddenNotifications ?? []).toHaveLength(0);

    const { data: hiddenInvoices, error: hiddenInvoicesError } = await parent
      .from("school_student_invoices").select("id")
      .eq("school_id", schoolId).eq("invoice_number", "CI-2026-0001");
    expect(hiddenInvoicesError).toBeNull();
    expect(hiddenInvoices ?? []).toHaveLength(0);

    const { data: hiddenPayments, error: hiddenPaymentsError } = await parent
      .from("school_fee_payments").select("id").eq("school_id", schoolId);
    expect(hiddenPaymentsError).toBeNull();
    expect(hiddenPayments ?? []).toHaveLength(0);

    const { data: markReadRows, error: markReadError } = await parent
      .from("school_parent_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notifications![0].id)
      .select("id");
    expect(markReadError).toBeNull();
    expect(markReadRows ?? []).toHaveLength(0);
  } finally {
    const { error: restoreError } = await manager
      .from("school_parent_student_links")
      .update({ status: "active", ended_at: null })
      .eq("id", link!.id);
    expect(restoreError, "Restore the isolated CI parent link for later checks").toBeNull();
  }
});

test("Parent A and Parent B remain isolated from each other's school fee records", async ({ page }, testInfo) => {
  void page;
  test.skip(testInfo.project.name === "mobile-chromium", "Database-only parent isolation runs once.");
  const parentA = await signIn("ci-parent@masterminds.test");
  const parentB = await signIn("ci-parent-b@masterminds.test");
  const { data: parentAInvoices, error: parentAError } = await parentA
    .from("school_student_invoices").select("invoice_number").eq("school_id", schoolId);
  const { data: parentBInvoices, error: parentBError } = await parentB
    .from("school_student_invoices").select("invoice_number").eq("school_id", schoolId);
  expect(parentAError).toBeNull();
  expect(parentBError).toBeNull();
  expect(parentAInvoices?.some((row) => row.invoice_number === "CI-2026-0001")).toBe(true);
  expect(parentBInvoices ?? []).toHaveLength(0);
});
