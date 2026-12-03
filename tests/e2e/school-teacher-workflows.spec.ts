import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";

test.skip(!supabaseUrl || !supabaseKey, "School Teacher integration tests require the isolated local Supabase CI environment.");

async function authenticateAsSchoolTeacher(page: Page) {
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: "ci-teacher@masterminds.test",
    password: testPassword,
  });
  if (error || !data.session) {
    throw new Error(`CI School Teacher sign-in failed: ${error?.message ?? "No session returned"}`);
  }

  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ({ key, session }) => window.localStorage.setItem(key, JSON.stringify(session)),
    { key: storageKey, session: data.session },
  );
}

const teacherWorkflows = [
  { label: "Overview", heading: /Teacher workspace/i },
  { label: "My Classes", heading: /My classes/i },
  { label: "Curriculum Delivery", heading: /Curriculum delivery/i },
  { label: "Assessments & Marks", heading: /Assessments & marks/i },
  { label: "Questions & Quizzes", heading: /Questions & quizzes/i },
  { label: "Homework", heading: /Homework & assignments/i },
  { label: "Textbooks & Notes", heading: /Textbooks, notes & resources/i },
  { label: "Homeroom Attendance", heading: /Homeroom attendance/i },
  { label: "Behavior Reports", heading: /Student behavior reports/i },
  { label: "Messages", heading: /Class and parent communication/i },
  { label: "Assigned Tasks", heading: /Assigned tasks/i },
  { label: "My Leave", heading: /My Leave/i },
  { label: "Student Progress", heading: /Student progress/i },
] as const;

async function navigateToTeacherWorkflow(page: Page, label: string, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: label, exact: true }).click();
}

test("School Teacher workflows remain reachable on desktop, tablet and mobile", async ({ page }) => {
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await authenticateAsSchoolTeacher(page);

  const viewports = [
    { name: "desktop", width: 1440, height: 1000, mobile: false },
    { name: "tablet", width: 768, height: 1024, mobile: true },
    { name: "mobile", width: 390, height: 844, mobile: true },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/school/teacher", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Teacher workspace" })).toBeVisible({ timeout: 25_000 });

    for (const workflow of teacherWorkflows) {
      if (workflow.label !== "Overview") {
        await navigateToTeacherWorkflow(page, workflow.label, viewport.mobile);
      }
      await expect(
        page.getByRole("heading", { name: workflow.heading }).first(),
        `${viewport.name}: ${workflow.label} should render its own workspace`,
      ).toBeVisible({ timeout: 20_000 });
    }
  }

  expect(pageErrors, "Unexpected browser errors across School Teacher desktop/tablet/mobile workflows").toEqual([]);
});

test("School Teacher data and controls respect subject-only assignment boundaries", async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await authenticateAsSchoolTeacher(page);
  await page.goto("/school/teacher", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Teacher workspace" })).toBeVisible({ timeout: 25_000 });

  await page.getByRole("button", { name: "My Classes", exact: true }).click();
  await expect(page.getByRole("heading", { name: "My classes" })).toBeVisible();
  await expect(page.getByText("CI Student", { exact: true })).toBeVisible();
  await expect(page.getByText("Mathematics", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Grade 9 · A/).first()).toBeVisible();

  await page.getByRole("button", { name: "Assessments & Marks", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Assessments & marks" })).toBeVisible();
  const assessmentSection = page.getByLabel("Assigned section");
  await expect(assessmentSection.locator("option")).toHaveCount(2);
  await expect(assessmentSection.locator("option").nth(1)).toContainText("Grade 9 · A");
  await assessmentSection.selectOption({ index: 1 });
  const assessmentSubject = page.getByLabel("Assigned subject");
  await expect(assessmentSubject.locator("option")).toHaveCount(2);
  await expect(assessmentSubject.locator("option").nth(1)).toHaveText("Mathematics");

  await page.getByRole("button", { name: "Homeroom Attendance", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Homeroom attendance" })).toBeVisible();
  await expect(page.getByText("No homeroom section assigned")).toBeVisible();
  await expect(page.getByRole("button", { name: /Submit attendance/i })).toHaveCount(0);

  await page.getByRole("button", { name: "Behavior Reports", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Student behavior reports" })).toBeVisible();
  const behaviorStudent = page.getByLabel("Student");
  await expect(behaviorStudent.locator("option")).toHaveCount(2);
  await expect(behaviorStudent.locator("option").nth(1)).toContainText("CI Student");

  await page.getByRole("button", { name: "Messages", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Class and parent communication" })).toBeVisible();
  const messageStudent = page.getByLabel("Student");
  await expect(messageStudent.locator("option")).toHaveCount(2);
  await expect(messageStudent.locator("option").nth(1)).toContainText("CI Student");
  await expect(page.getByLabel("Linked parent contacts")).toBeVisible();

  await page.getByRole("button", { name: "Student Progress", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Student progress" })).toBeVisible();
  await expect(page.getByText("not official report-card averages or school-wide rankings")).toBeVisible();
  await expect(page.getByRole("heading", { name: "My performance evaluations" })).toBeVisible();

  await expect(page.getByRole("button", { name: "Teacher Assignments", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "School Structure", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Results & Publication", exact: true })).toHaveCount(0);
  expect(pageErrors, "Unexpected browser errors in School Teacher assignment-scope checks").toEqual([]);
});
