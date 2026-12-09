import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";
const schoolId = "20000000-0000-4000-8000-000000000001";
const invoiceNumber = "CI-2026-0001";
const otherSchoolId = "20000000-0000-4000-8000-000000000002";

test.describe.configure({ mode: "serial" });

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

async function authenticatePage(page: Page, email = "ci-finance@masterminds.test") {
  const client = await signIn(email);
  const { data } = await client.auth.getSession();
  const session = data.session;
  if (!session) throw new Error("CI School Finance session was not created.");
  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)),
    { key: storageKey, value: session },
  );
}

test("School Finance workflows render on desktop, tablet and mobile", async ({ page }, testInfo) => {
  // This suite shares one mutable seeded invoice and already covers all three
  // viewport sizes in one run, so execute it only in the desktop Playwright project.
  test.skip(
    testInfo.project.name === "mobile-chromium",
    "Viewport coverage runs inside this test; avoid a second concurrent invoice lifecycle.",
  );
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
    const overviewHeading = page.getByRole("heading", { name: /School finance overview/i });
    try {
      await expect(overviewHeading).toBeVisible({ timeout: 25_000 });
    } catch (error) {
      const routeDiagnostics = {
        url: page.url(),
        bodyText: (await page.locator("body").innerText()).slice(0, 4_000),
        pageErrors,
      };
      throw new Error(
        `School Finance route did not reach its Overview workspace at ${viewport.name}: ${JSON.stringify(routeDiagnostics)}`,
        { cause: error },
      );
    }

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
      if (workflow.label === "Invoices") {
        const reminderInvoiceSelect = page.getByLabel("Published outstanding invoice");
        await expect(reminderInvoiceSelect.locator("option")).toHaveCount(1);
        await expect(page.getByText("Awaiting HR publication").first()).toBeVisible();
        const search = page.getByRole("textbox", { name: "Search invoices" });
        await expect(search).toBeVisible();
        await search.fill(invoiceNumber);
        await expect(page.getByText(invoiceNumber, { exact: true })).toBeVisible();
        await search.fill("no-such-ci-invoice");
        await expect(page.getByText("No matching invoices")).toBeVisible();
        await search.clear();
      }
      if (workflow.label === "Payments & Receipts") {
        await expect(page.getByRole("textbox", { name: "Search payments" })).toBeVisible();
        await expect(page.getByLabel("Receipt status")).toBeVisible();
        await expect(page.getByText(/loaded records/)).toBeVisible();
      }
      if (workflow.label === "Finance Reports") {
        await expect(page.getByLabel("Report from date")).toBeVisible();
        await expect(page.getByLabel("Report to date")).toBeVisible();
        await expect(page.getByLabel("Report grade")).toBeVisible();
        await expect(page.getByLabel("Report section")).toBeVisible();
        await expect(page.getByRole("button", { name: "Export CSV" })).toBeVisible();
        if (viewport.name === "desktop") {
          await page.getByRole("button", { name: "Generate full report" }).click();
          await expect(page.getByText(/Full report loaded across \d+ invoices and \d+ payments and (?:50[1-9]|5[1-9]\d|[6-9]\d{2,}|\d{4,}) audit events\./).first()).toBeVisible({ timeout: 30_000 });
          await expect(page.getByRole("button", { name: "Export CSV" })).toBeEnabled();
          const [reportDownload] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("button", { name: "Export CSV" }).click(),
          ]);
          expect(reportDownload.suggestedFilename()).toMatch(/^school-finance-report-\d{4}-\d{2}-\d{2}\.csv$/);
          const downloadPath = await reportDownload.path();
          expect(downloadPath).toBeTruthy();
          const csvText = await readFile(downloadPath!, "utf8");
          expect((csvText.match(/"Audit event"/g) ?? []).length).toBeGreaterThan(500);
        }
      }
    }
  }

  expect(pageErrors, "Unexpected browser errors in School Finance desktop/tablet/mobile workflows").toEqual([]);
});

test("Finance can read its school ledger but School Manager cannot perform Finance transactions", async ({ page }, testInfo) => {
  void page;
  test.skip(
    testInfo.project.name === "mobile-chromium",
    "Finance integration tests share one mutable seeded invoice; run only in desktop project.",
  );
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

test("Invoice generation is idempotent, unpublished reminders are blocked, and Manager resolves follow-ups", async ({ page }, testInfo) => {
  void page;
  test.skip(testInfo.project.name === "mobile-chromium", "This test mutates the shared CI follow-up fixture; run it once in the desktop project.");
  const finance = await signIn("ci-finance@masterminds.test");
  const manager = await signIn("ci-manager@masterminds.test");
  const { data: invoice, error: invoiceError } = await finance
    .from("school_student_invoices")
    .select("id,fee_structure_id,balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .single();
  expect(invoiceError).toBeNull();
  expect(invoice).toBeTruthy();
  expect(Number(invoice?.balance)).toBeGreaterThan(0);

  const { data: generatedCount, error: generationError } = await finance.rpc("school_generate_student_invoices", {
    p_fee_structure_id: invoice!.fee_structure_id,
    p_section_id: null,
  });
  expect(generationError, "Re-running invoice generation must be idempotent").toBeNull();
  expect(generatedCount).toBe(0);

  const { error: prematureReminderError } = await finance.rpc("school_send_fee_reminder", {
    p_invoice_id: invoice!.id,
    p_message: "CI pre-publication reminder must be rejected",
  });
  expect(prematureReminderError, "An unpublished invoice must not be disclosed through a parent reminder").not.toBeNull();
  expect(prematureReminderError?.message).toMatch(/published before parent reminders/i);

  const { data: followupId, error: followupError } = await finance.rpc("school_report_unpaid_invoice_to_admin", {
    p_invoice_id: invoice!.id,
    p_note: "CI verify manager review and resolution workflow",
  });
  expect(followupError).toBeNull();
  expect(followupId).toBeTruthy();

  const { data: managerFollowup, error: managerReadError } = await manager
    .from("school_finance_followups")
    .select("id,status")
    .eq("id", followupId)
    .single();
  expect(managerReadError).toBeNull();
  expect(managerFollowup?.status).toBe("pending");

  const { data: resolved, error: resolutionError } = await manager.rpc("school_resolve_finance_followup", {
    p_followup_id: followupId,
    p_note: "CI Manager reviewed the unpaid account.",
  });
  expect(resolutionError).toBeNull();
  expect(resolved).toBe(true);

  const { data: resolvedFollowup, error: resolvedReadError } = await manager
    .from("school_finance_followups")
    .select("status,resolution_note")
    .eq("id", followupId)
    .single();
  expect(resolvedReadError).toBeNull();
  expect(resolvedFollowup?.status).toBe("resolved");
  expect(resolvedFollowup?.resolution_note).toBe("CI Manager reviewed the unpaid account.");

  const { error: financeResolveDenied } = await finance.rpc("school_resolve_finance_followup", {
    p_followup_id: followupId,
    p_note: "Finance must not resolve its own escalation",
  });
  expect(financeResolveDenied).not.toBeNull();
  expect(financeResolveDenied?.message).toMatch(/School Admin or Manager permission required/i);
});

test("Parent cannot see a school invoice before HR publication", async ({ page }, testInfo) => {
  void page;
  test.skip(
    testInfo.project.name === "mobile-chromium",
    "The shared CI invoice is mutated by the desktop lifecycle test; parent RLS is asserted once before publication on desktop.",
  );
  const parent = await signIn("ci-parent@masterminds.test");
  const { data, error } = await parent
    .from("school_student_invoices")
    .select("id,invoice_number")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber);

  expect(error, "Parent invoice query should be allowed but filtered by publication RLS").toBeNull();
  expect(data ?? []).toHaveLength(0);
});



test("HR publication unlocks parent visibility and Finance payment lifecycle stays ledger-backed", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "The invoice/payment lifecycle and receipt UI verification share one mutable CI invoice; run once on desktop.");
  const finance = await signIn("ci-finance@masterminds.test");
  const hrDirector = await signIn("ci-hr-director@masterminds.test");
  const parent = await signIn("ci-parent@masterminds.test");

  const { data: invoice, error: invoiceReadError } = await finance
    .from("school_student_invoices")
    .select("id,invoice_number,amount,paid_amount,balance,status,published_at")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .single();

  expect(invoiceReadError).toBeNull();
  expect(invoice).toBeTruthy();
  expect(invoice?.published_at).toBeNull();
  expect(Number(invoice?.balance)).toBe(1000);

  const { data: hrInvoice, error: hrInvoiceReadError } = await hrDirector
    .from("school_student_invoices")
    .select("id,invoice_number,published_at")
    .eq("id", invoice!.id)
    .single();
  expect(hrInvoiceReadError, "HR Director can inspect the invoice before publication").toBeNull();
  expect(hrInvoice?.invoice_number).toBe(invoiceNumber);

  const { error: hrPaymentDenied } = await hrDirector.rpc("school_record_fee_payment", {
    p_invoice_id: invoice!.id,
    p_amount: 1,
    p_payment_method: "cash",
    p_reference: "CI HR separation-of-duties probe",
  });
  expect(hrPaymentDenied, "HR Director must not record payments").not.toBeNull();
  expect(hrPaymentDenied?.message).toMatch(/School Finance permission required/i);

  const { error: financePublishDenied } = await finance.rpc("school_hr_publish_student_invoice", {
    p_invoice_id: invoice!.id,
  });
  expect(financePublishDenied, "Finance must not publish its own invoices").not.toBeNull();
  expect(financePublishDenied?.message).toMatch(/active HR Director appointment/i);

  const { data: publication, error: publicationError } = await hrDirector.rpc(
    "school_hr_publish_student_invoice",
    { p_invoice_id: invoice!.id },
  );
  expect(publicationError, "The separate CI HR Director identity has the guarded publication appointment").toBeNull();
  expect(publication?.published).toBe(true);
  expect(publication?.already_published).toBe(false);

  const { data: parentInvoices, error: parentInvoiceError } = await parent
    .from("school_student_invoices")
    .select("id,invoice_number,published_at,balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber);
  expect(parentInvoiceError).toBeNull();
  expect(parentInvoices).toHaveLength(1);
  expect(parentInvoices?.[0].published_at).toBeTruthy();

  const { data: publicationNotices, error: publicationNoticeError } = await parent
    .from("school_parent_notifications")
    .select("id,title,message")
    .eq("school_id", schoolId)
    .eq("title", "School fee invoice published")
    .ilike("message", "%" + invoiceNumber + "%");
  expect(publicationNoticeError).toBeNull();
  expect(publicationNotices?.length).toBeGreaterThan(0);

  const { data: reminderCount, error: reminderError } = await finance.rpc("school_send_fee_reminder", {
    p_invoice_id: invoice!.id,
    p_message: "CI published invoice reminder",
  });
  expect(reminderError).toBeNull();
  expect(reminderCount).toBe(1);

  const { data: parentReminderNotices, error: parentReminderError } = await parent
    .from("school_parent_notifications")
    .select("id,title,message")
    .eq("school_id", schoolId)
    .eq("title", "School fee payment reminder")
    .ilike("message", "%CI published invoice reminder%");
  expect(parentReminderError).toBeNull();
  expect(parentReminderNotices?.length).toBe(1);

  const parentB = await signIn("ci-parent-b@masterminds.test");
  const { data: unrelatedParentReminders, error: unrelatedReminderError } = await parentB
    .from("school_parent_notifications")
    .select("id")
    .eq("school_id", schoolId)
    .eq("title", "School fee payment reminder")
    .ilike("message", "%CI published invoice reminder%");
  expect(unrelatedReminderError).toBeNull();
  expect(unrelatedParentReminders ?? []).toHaveLength(0);

  const { data: firstPaymentId, error: partialPaymentError } = await finance.rpc(
    "school_record_fee_payment",
    {
      p_invoice_id: invoice!.id,
      p_amount: 400,
      p_payment_method: "cash",
      p_reference: "CI partial payment",
    },
  );
  expect(partialPaymentError).toBeNull();
  expect(firstPaymentId).toBeTruthy();

  const { data: afterPartial, error: partialReadError } = await finance
    .from("school_student_invoices")
    .select("paid_amount,balance,status")
    .eq("id", invoice!.id)
    .single();
  expect(partialReadError).toBeNull();
  expect(Number(afterPartial?.paid_amount)).toBe(400);
  expect(Number(afterPartial?.balance)).toBe(600);
  expect(afterPartial?.status).toBe("partial");

  const { data: secondPaymentId, error: fullPaymentError } = await finance.rpc(
    "school_record_fee_payment",
    {
      p_invoice_id: invoice!.id,
      p_amount: 600,
      p_payment_method: "bank_transfer",
      p_reference: "CI final payment",
    },
  );
  expect(fullPaymentError).toBeNull();
  expect(secondPaymentId).toBeTruthy();

  const { data: afterFull, error: fullReadError } = await finance
    .from("school_student_invoices")
    .select("paid_amount,balance,status")
    .eq("id", invoice!.id)
    .single();
  expect(fullReadError).toBeNull();
  expect(Number(afterFull?.paid_amount)).toBe(1000);
  expect(Number(afterFull?.balance)).toBe(0);
  expect(afterFull?.status).toBe("paid");

  const { data: receipts, error: receiptError } = await finance
    .from("school_fee_payments")
    .select("id,invoice_id,amount,receipt_number,status")
    .eq("invoice_id", invoice!.id)
    .order("received_at", { ascending: true });
  expect(receiptError).toBeNull();
  expect(receipts).toHaveLength(2);
  expect(receipts?.every((receipt) => Boolean(receipt.receipt_number))).toBe(true);

  const { data: hrPaymentRecords, error: hrPaymentReadError } = await hrDirector
    .from("school_fee_payments")
    .select("id,amount,receipt_number,status")
    .eq("invoice_id", invoice!.id);
  expect(hrPaymentReadError, "HR Director retains read-only payment and receipt visibility").toBeNull();
  expect(hrPaymentRecords).toHaveLength(2);

  const financeContext = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  try {
    const financePage = await financeContext.newPage();
    await authenticatePage(financePage);
    await financePage.goto("/school/finance", { waitUntil: "domcontentloaded" });
    await expect(financePage.getByRole("heading", { name: /School finance overview/i })).toBeVisible();
    await financePage.getByRole("button", { name: "Payments & Receipts", exact: true }).click();
    await expect(financePage.getByRole("button", { name: "Print receipt" }).first()).toBeVisible();
  } finally {
    await financeContext.close();
  }

  const { data: parentReceipts, error: parentReceiptError } = await parent
    .from("school_fee_payments")
    .select("id,invoice_id,amount,receipt_number,status")
    .eq("invoice_id", invoice!.id);
  expect(parentReceiptError).toBeNull();
  expect(parentReceipts).toHaveLength(2);

  const { error: hrReverseDenied } = await hrDirector.rpc("school_reverse_fee_payment", {
    p_payment_id: firstPaymentId,
    p_reason: "CI HR reversal denial probe",
  });
  expect(hrReverseDenied, "HR Director must not reverse Finance payments").not.toBeNull();
  expect(hrReverseDenied?.message).toMatch(/School Finance permission required/i);

  const { error: reverseError } = await finance.rpc("school_reverse_fee_payment", {
    p_payment_id: firstPaymentId,
    p_reason: "CI reversal verification",
  });
  expect(reverseError).toBeNull();

  const { data: afterReversal, error: reversalReadError } = await finance
    .from("school_student_invoices")
    .select("paid_amount,balance,status")
    .eq("id", invoice!.id)
    .single();
  expect(reversalReadError).toBeNull();
  expect(Number(afterReversal?.paid_amount)).toBe(600);
  expect(Number(afterReversal?.balance)).toBe(400);
  expect(afterReversal?.status).toBe("partial");

  const { data: reversedReceipt, error: reversedReceiptError } = await finance
    .from("school_fee_payments")
    .select("status,reversal_reason,receipt_number")
    .eq("id", firstPaymentId)
    .single();
  expect(reversedReceiptError).toBeNull();
  expect(reversedReceipt?.status).toBe("reversed");
  expect(reversedReceipt?.reversal_reason).toBe("CI reversal verification");
  expect(reversedReceipt?.receipt_number).toBe(receipts?.[0].receipt_number);

  const { error: duplicateReversalError } = await finance.rpc("school_reverse_fee_payment", {
    p_payment_id: firstPaymentId,
    p_reason: "CI duplicate reversal must fail",
  });
  expect(duplicateReversalError).not.toBeNull();
  expect(duplicateReversalError?.message).toMatch(/confirmed payment/i);
});

test("Concurrent payments cannot over-collect an invoice", async ({ page }, testInfo) => {
  void page;
  test.skip(testInfo.project.name === "mobile-chromium", "The concurrent payment assertion depends on the desktop-only invoice lifecycle fixture.");
  const finance = await signIn("ci-finance@masterminds.test");
  const { data: invoice, error: invoiceError } = await finance
    .from("school_student_invoices")
    .select("id,balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .single();
  expect(invoiceError).toBeNull();
  expect(Number(invoice?.balance)).toBe(400);

  const attempts = await Promise.all([
    finance.rpc("school_record_fee_payment", {
      p_invoice_id: invoice!.id,
      p_amount: 300,
      p_payment_method: "cash",
      p_reference: "CI concurrent payment A",
    }),
    finance.rpc("school_record_fee_payment", {
      p_invoice_id: invoice!.id,
      p_amount: 300,
      p_payment_method: "bank_transfer",
      p_reference: "CI concurrent payment B",
    }),
  ]);
  expect(attempts.filter((attempt) => !attempt.error)).toHaveLength(1);
  expect(attempts.filter((attempt) => attempt.error)).toHaveLength(1);

  const { data: afterConcurrent, error: concurrentReadError } = await finance
    .from("school_student_invoices")
    .select("paid_amount,balance,status")
    .eq("id", invoice!.id)
    .single();
  expect(concurrentReadError).toBeNull();
  expect(Number(afterConcurrent?.paid_amount)).toBe(900);
  expect(Number(afterConcurrent?.balance)).toBe(100);
  expect(afterConcurrent?.status).toBe("partial");
});

test("Parent B cannot read Parent A published invoice or payment receipts", async ({ page }, testInfo) => {
  void page;
  test.skip(testInfo.project.name === "mobile-chromium", "This parent-isolation assertion depends on the desktop invoice lifecycle publication fixture.");
  const finance = await signIn("ci-finance@masterminds.test");
  const parentA = await signIn("ci-parent@masterminds.test");
  const parentB = await signIn("ci-parent-b@masterminds.test");

  const { data: invoice, error: invoiceError } = await finance
    .from("school_student_invoices")
    .select("id,invoice_number")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .single();
  expect(invoiceError).toBeNull();
  expect(invoice).toBeTruthy();

  const { data: parentAInvoices, error: parentAError } = await parentA
    .from("school_student_invoices")
    .select("id,invoice_number")
    .eq("id", invoice!.id);
  expect(parentAError).toBeNull();
  expect(parentAInvoices).toHaveLength(1);

  const { data: parentBInvoices, error: parentBError } = await parentB
    .from("school_student_invoices")
    .select("id,invoice_number")
    .eq("id", invoice!.id);
  expect(parentBError).toBeNull();
  expect(parentBInvoices ?? []).toHaveLength(0);

  const { data: parentBPayments, error: parentBPaymentsError } = await parentB
    .from("school_fee_payments")
    .select("id,invoice_id,receipt_number")
    .eq("invoice_id", invoice!.id);
  expect(parentBPaymentsError).toBeNull();
  expect(parentBPayments ?? []).toHaveLength(0);
});

test("Finance cannot read invoices belonging to another school", async () => {
  const finance = await signIn("ci-finance@masterminds.test");
  const { data, error } = await finance
    .from("school_student_invoices")
    .select("id,school_id,invoice_number")
    .eq("school_id", otherSchoolId);
  expect(error).toBeNull();
  expect(data ?? []).toHaveLength(0);
  const { data: payments, error: paymentError } = await finance
    .from("school_fee_payments")
    .select("id,school_id,receipt_number")
    .eq("school_id", otherSchoolId);
  expect(paymentError).toBeNull();
  expect(payments ?? []).toHaveLength(0);
});


test("An unpaid school invoice does not block student access to Learn", async ({ page }) => {
  const finance = await signIn("ci-finance@masterminds.test");
  const { data: invoice, error } = await finance
    .from("school_student_invoices")
    .select("balance")
    .eq("school_id", schoolId)
    .eq("invoice_number", invoiceNumber)
    .single();
  expect(error).toBeNull();
  expect(Number(invoice?.balance)).toBeGreaterThan(0);

  await authenticatePage(page, "ci-student@masterminds.test");
  await page.goto("/learn", { waitUntil: "domcontentloaded" });
  await expect(page).not.toHaveURL(/(?:billing|finance|payment)/i);
  await expect(page.locator("body")).not.toContainText(/payment required|pay (?:your )?school fees to continue|access blocked due to unpaid fees/i);
});
