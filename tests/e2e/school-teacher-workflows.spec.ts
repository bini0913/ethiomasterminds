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
  return { client, userId: data.user.id };
}

async function authenticateTeacherClient(email: string) {
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: testPassword });
  if (error || !data.session) {
    throw new Error(`CI teacher identity sign-in failed for ${email}: ${error?.message ?? "No session returned"}`);
  }
  return client;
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

test("School Teacher data and controls respect assigned section and subject boundaries", async ({ page }) => {
  test.setTimeout(120_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") console.log("School Teacher browser console error", message.text());
  });
  const { client, userId } = await authenticateAsSchoolTeacher(page);
  const { data: ownMemberships, error: ownMembershipError } = await client
    .from("school_memberships")
    .select("id,school_id,school_role,status")
    .eq("user_id", userId)
    .eq("status", "active");
  const membershipIds = (ownMemberships ?? []).map((membership) => membership.id);
  const { data: visibleSchools, error: visibleSchoolsError } = await client
    .from("schools")
    .select("id")
    .eq("id", "20000000-0000-4000-8000-000000000001");
  const { data: ownAssignments, error: ownAssignmentsError } = membershipIds.length
    ? await client.from("school_teacher_assignments")
        .select("id,teacher_membership_id,section_id,assignment_kind,subject_name")
        .eq("school_id", "20000000-0000-4000-8000-000000000001")
        .in("teacher_membership_id", membershipIds)
    : { data: [], error: null };
  console.log("School Teacher browser bootstrap diagnostics", JSON.stringify({
    userId,
    ownMembershipError: ownMembershipError?.message ?? null,
    ownMemberships,
    visibleSchoolsError: visibleSchoolsError?.message ?? null,
    visibleSchools,
    ownAssignmentsError: ownAssignmentsError?.message ?? null,
    ownAssignments,
  }));
  expect(ownMembershipError, "Teacher must be able to read their own active school membership").toBeNull();
  expect(ownMemberships?.length ?? 0, "CI teacher must resolve to one active school membership").toBe(1);
  expect(visibleSchoolsError, "Teacher must be able to read their active school").toBeNull();
  expect(visibleSchools?.length ?? 0, "CI teacher's active school must be visible").toBe(1);
  expect(ownAssignments?.length ?? 0, "CI teacher's active membership must resolve its subject and homeroom assignments").toBe(2);
  expect(new Set((ownAssignments ?? []).map((assignment) => assignment.section_id)).size, "Both assignment kinds stay in the same assigned section").toBe(1);
  const { data: exactAssignmentRows, error: exactAssignmentError } = await client
    .from("school_teacher_assignments")
    .select("id,section_id,subject_name,assignment_kind")
    .eq("school_id", "20000000-0000-4000-8000-000000000001")
    .eq("teacher_membership_id", "70000000-0000-4000-8000-000000000002");
  const { data: exactSectionRows, error: exactSectionError } = await client
    .from("school_sections")
    .select("id,academic_year_id,grade_label,section_name,homeroom_teacher_id")
    .eq("school_id", "20000000-0000-4000-8000-000000000001");
  console.log("School Teacher exact workspace query diagnostics", JSON.stringify({
    exactAssignmentError: exactAssignmentError?.message ?? null,
    exactAssignmentRows,
    exactSectionError: exactSectionError?.message ?? null,
    exactSectionRows,
  }));

  await page.goto("/school/teacher", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Teacher workspace" })).toBeVisible({ timeout: 25_000 });

  const mobile = test.info().project.name === "mobile-chromium";
  await navigateToTeacherWorkflow(page, "My Classes", mobile);
  await expect(page.getByRole("heading", { name: "My classes" })).toBeVisible();
  // My Classes is a summary workspace; exact assignment visibility is asserted
  // against the assigned-section selector in Assessments & Marks below.

  await navigateToTeacherWorkflow(page, "Assessments & Marks", mobile);
  await expect(page.getByRole("heading", { name: "Assessments & marks" })).toBeVisible();
  console.log("School Teacher workspace UI diagnostics", JSON.stringify({
    alerts: await page.locator('[role="alert"]').allTextContents(),
    pageErrors,
  }));
  const assessmentSection = page.getByLabel("Assigned section");
  await expect(assessmentSection.locator("option")).toHaveCount(2, { timeout: 30_000 });
  await expect(assessmentSection.locator("option").nth(1)).toContainText("Grade 9 A");
  await assessmentSection.selectOption({ index: 1 });
  const assessmentSubject = page.getByLabel("Assigned subject");
  await expect(assessmentSubject.locator("option")).toHaveCount(2, { timeout: 30_000 });
  await expect(assessmentSubject.locator("option").nth(1)).toHaveText("Mathematics");

  await navigateToTeacherWorkflow(page, "Homeroom Attendance", mobile);
  await expect(page.getByRole("heading", { name: "Homeroom attendance" })).toBeVisible();
  await expect(page.getByLabel("Homeroom section")).toBeVisible();
  await expect(page.getByRole("button", { name: /Submit attendance/i })).toBeVisible();

  await navigateToTeacherWorkflow(page, "Behavior Reports", mobile);
  await expect(page.getByRole("heading", { name: "Student behavior reports" })).toBeVisible();
  const behaviorStudent = page.getByLabel("Student").first();
  expect(await behaviorStudent.locator("option").count()).toBeGreaterThan(1);
  await expect(behaviorStudent.locator("option").nth(1)).toContainText("CI Student");
  await expect(behaviorStudent.locator("option").nth(1)).toContainText("Grade 9 A", { timeout: 30_000 });

  await navigateToTeacherWorkflow(page, "Messages", mobile);
  await expect(page.getByRole("heading", { name: "Class and parent communication" })).toBeVisible();
  const messageStudent = page.getByLabel("Student").first();
  expect(await messageStudent.locator("option").count()).toBeGreaterThan(1);
  await expect(messageStudent.locator("option").nth(1)).toContainText("CI Student");
  await expect(messageStudent.locator("option")).toHaveCount(await behaviorStudent.locator("option").count());
  await expect(page.getByLabel("Linked parent contacts")).toBeVisible();

  await navigateToTeacherWorkflow(page, "Student Progress", mobile);
  await expect(page.getByRole("heading", { name: "Student progress" })).toBeVisible();
  await expect(page.getByText("not official report-card averages or school-wide rankings")).toBeVisible();
  await expect(page.getByRole("heading", { name: "My performance evaluations" })).toBeVisible();

  await expect(page.getByRole("button", { name: "Teacher Assignments", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "School Structure", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Results & Publication", exact: true })).toHaveCount(0);
  expect(pageErrors, "Unexpected browser errors in School Teacher assignment-scope checks").toEqual([]);
});


test("Subject-only teacher cannot access homeroom attendance submission", async ({ page }) => {
  test.setTimeout(60_000);
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email: "ci-subject-only-teacher@masterminds.test",
    password: testPassword,
  });
  if (error || !data.session) {
    throw new Error(`CI subject-only teacher sign-in failed: ${error?.message ?? "No session returned"}`);
  }
  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ({ key, session }) => window.localStorage.setItem(key, JSON.stringify(session)),
    { key: storageKey, session: data.session },
  );

  await page.goto("/school/teacher", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Teacher workspace" })).toBeVisible({ timeout: 25_000 });
  const mobile = test.info().project.name === "mobile-chromium";
  await navigateToTeacherWorkflow(page, "Homeroom Attendance", mobile);
  await expect(page.getByRole("heading", { name: "Homeroom attendance" })).toBeVisible();
  await expect(page.getByText("No homeroom section assigned")).toBeVisible();
  await expect(page.getByRole("button", { name: /Submit attendance/i })).toHaveCount(0);
});

test("School Teacher authorization is enforced for assigned, unassigned, suspended and cross-school identities", async () => {
  test.setTimeout(60_000);
  const schoolId = "20000000-0000-4000-8000-000000000001";
  const sectionId = "40000000-0000-4000-8000-000000000001";
  const studentMembershipId = "70000000-0000-4000-8000-000000000001";
  const actors = [
    { label: "assigned teacher", email: "ci-teacher@masterminds.test", shouldCreate: true, expectedAssignmentRows: 2 },
    { label: "unassigned teacher", email: "ci-unassigned-teacher@masterminds.test", shouldCreate: false, expectedAssignmentRows: 0 },
    { label: "suspended teacher", email: "ci-suspended-teacher@masterminds.test", shouldCreate: false, expectedAssignmentRows: 0 },
    { label: "teacher from another school", email: "ci-cross-school-teacher@masterminds.test", shouldCreate: false, expectedAssignmentRows: 0 },
  ] as const;

  for (const actor of actors) {
    const client = await authenticateTeacherClient(actor.email);
    const { data: assignments, error: assignmentError } = await client
      .from("school_teacher_assignments")
      .select("id")
      .eq("school_id", schoolId);
    expect(assignmentError, `${actor.label}: assignment query should be authorized`).toBeNull();
    expect(assignments?.length ?? 0, `${actor.label}: only visible assignments in the target school`).toBe(actor.expectedAssignmentRows);

    const { data: students, error: studentError } = await client
      .from("school_memberships")
      .select("id")
      .eq("id", studentMembershipId);
    expect(studentError, `${actor.label}: student roster query should be authorized`).toBeNull();
    expect(students?.length ?? 0, `${actor.label}: target student roster visibility`).toBe(actor.shouldCreate ? 1 : 0);

    const { data, error } = await client.rpc("school_teacher_create_and_submit_quiz", {
      p_title: `CI identity authorization ${test.info().project.name}`,
      p_description: "Isolated authorization matrix test",
      p_section_id: sectionId,
      p_subject_name: "Mathematics",
      p_difficulty: "easy",
      p_time_limit: 15,
      p_questions: [{
        question_text: "Which value is an even number?",
        options: ["2", "3"],
        correct_answer: "2",
        points: 10,
      }],
    });

    if (actor.shouldCreate) {
      expect(error, `${actor.label}: assigned teacher may create a quiz`).toBeNull();
      expect(data, `${actor.label}: successful quiz creation returns an id`).toBeTruthy();
    } else {
      expect(error, `${actor.label}: must not create a quiz for another teacher's section`).not.toBeNull();
      expect(data, `${actor.label}: denied creation must not return a quiz id`).toBeNull();
    }
  }
});
