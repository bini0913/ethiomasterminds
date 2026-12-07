import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";
const schoolId = "20000000-0000-4000-8000-000000000001";
const invoiceNumber = "CI-2026-0001";

test.skip(
  !supabaseUrl || !supabaseKey,
  "School Finance integration tests require the isolated local Supabase CI environment.",
);

async function signIn(email: string) {
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: testPassword,
  });
  if (error || !data.session) {
    throw new Error(`CI School Finance sign-in failed for ${email}: ${error?.message ?? "No session returned"}`);
  }
  return client;
}

async function authenticatePage(page: Page) {
  const client = await signIn("ci-finance@masterminds.test");
  const { data } = await client.auth.getSession();
  const session = data.session;
  if (!session) throw new Error("CI School Finance session was not created.");
  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: session },
  );
}

test("School Finance workflows render on desktop, tablet and mobile", async ({ page }) => {
  test.setTimeout(150_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await authenticatePage(page);

  const workflows = [
    { label: "Overview", heading: /School finance overview/i },
    { label: "Fee Structures", heading: /Fee structures/i },
    { label: "Invoices", heading: /Invoices & parent reminders/i },
    { label: "Payments & Receipts", heading: /Payments & receipts/i },
    { label: "Unpaid Follow-ups", heading: /Unpaid invoice follow-ups/i },
    { label: "Finance Reports", heading: /Finance reports/i },
    { label: "My Leave", heading: /My Leave/i },
  ] as const;

  for (const viewport of [
    { name: "desktop", width: 1440, height: 1000, mobileNav: false },
    { name: "tablet", width: 768, height: 1024, mobileNav: true },
    { name: "mobile", width: 390, height: 844, mobileNav: true },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/school/finance", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /School finance overview/i })).toBeVisible({
      timeout: 25_000,
    });

    for (const workflow of workflows) {
      if (workflow.label !== "Overview") {
        if (viewport.mobileNav) {
          await page.getByRole("button", { name: "Open navigation" }).click();
        }
        await page.getByRole("button", { name: workflow.label, exact: true }).click();
      }
      await expect(
        page.getByRole("heading", { name: workflow.heading }).first(),
        `${viewport.name}: ${workflow.label} should render its own Finance workspace`,
      ).toBeVisible({ timeout: 20_000 });
    }
  }

  expect(pageErrors, "Unexpected browser errors in School Finance desktop/tablet/mobile workflows").toEqual([]);
});

test("Finance can read its school ledger but School Manager cannot perform Finance transactions", async () => {
  const finance = await signIn("ci-finance@masterminds.test");
  const manager = await signIn("ci-manager@masterminds.test");

  const { data: financeInvoice, error: financeReadError } = await finance
    .from("school_student_invoices")
    .select("id,invoice_number,balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .maybeSingle();

  expect(financeReadError, "Finance should read its own school's invoice").toBeNull();
  expect(financeInvoice?.invoice_number).toBe(invoiceNumber);

  const { data: managerInvoice, error: managerReadError } = await manager
    .from("school_student_invoices")
    .select("id,invoice_number,balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .maybeSingle();

  expect(managerReadError, "School Manager should be able to inspect school finance records").toBeNull();
  expect(managerInvoice?.invoice_number).toBe(invoiceNumber);
  if (!managerInvoice) throw new Error("CI School Manager could not read the expected school invoice.");

  const { error: managerPaymentError } = await manager.rpc("school_record_fee_payment", {
    p_invoice_id: managerInvoice!.id,
    p_amount: 0.01,
    p_payment_method: "cash",
    p_reference: "CI permission-boundary probe",
  });

  expect(managerPaymentError, "School Manager must not record Finance transactions").not.toBeNull();
  expect(managerPaymentError?.message).toMatch(/School Finance permission required/i);
});

test("Parent cannot see a school invoice before HR publication", async () => {
  const parent = await signIn("ci-parent@masterminds.test");
  const { data, error } = await parent
    .from("school_student_invoices")
    .select("id,invoice_number")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber);

  expect(error, "Parent invoice query should be allowed but filtered by publication RLS").toBeNull();
  expect(data ?? []).toHaveLength(0);
});
