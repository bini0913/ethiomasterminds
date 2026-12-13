import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD;
const schoolId = "20000000-0000-4000-8000-000000000001";
const studentMembershipId = "70000000-0000-4000-8000-000000000001";
const otherSchoolStudentMembershipId = "70000000-0000-4000-8000-000000000018";

test.describe.configure({ mode: "serial" });
test.skip(!supabaseUrl || !supabaseKey || !testPassword, "Requires isolated local Supabase CI.");

async function signIn(email = "ci-student@masterminds.test") {
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: testPassword! });
  if (error || !data.session) throw new Error(`Student CI sign-in failed: ${error?.message ?? "No session"}`);
  return { client, session: data.session };
}

async function authenticatePage(page: Page) {
  const { session } = await signIn();
  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, JSON.stringify(value)), {
    key: storageKey,
    value: session,
  });
}

async function navigate(page: Page, label: string, _mobile: boolean) {
  await page.getByRole("navigation", { name: "School learning sections" }).getByRole("button", { name: label, exact: true }).click();
}

test("School Student Portal workspaces render on desktop, tablet and mobile", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chromium", "This test covers all three viewports in one desktop run.");
  test.setTimeout(180_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await authenticatePage(page);

  await page.goto("/school/student?section=homework", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Homework & assignments/i })).toBeVisible({ timeout: 30_000 });
  await page.goto("/school/student?section=results", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /My academic results/i })).toBeVisible({ timeout: 30_000 });

  const viewports = [
    { width: 1440, height: 1000, mobile: false },
    { width: 768, height: 1024, mobile: true },
    { width: 390, height: 844, mobile: true },
  ];
  const workspaces = [
    ["My Results", /My academic results/i],
    ["Homework", /Homework & assignments/i],
    ["Attendance", /My attendance/i],
    ["Behavior", /My behavior record/i],
    ["Textbooks & Library", /Textbooks & digital library/i],
    ["School Quizzes", /School quizzes/i],
    ["Announcements", /School announcements/i],
    ["Messages", /^Messages$/i],
  ] as const;

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/school/student", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("navigation", { name: "School learning sections" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /School Student Portal/i })).toHaveCount(0);

    for (const [label, heading] of workspaces) {
      await navigate(page, label, viewport.mobile);
      await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible({ timeout: 15_000 });
      const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(horizontalOverflow, `Student workspace ${label} must not overflow horizontally`).toBe(false);
    }

    const contact = page.getByLabel("Teacher or School Manager");
    await expect(contact.locator("option").filter({ hasText: "CI Teacher" })).toHaveCount(1);
    await expect(contact.locator("option").filter({ hasText: "CI Manager" })).toHaveCount(1);
  }

  await page.getByLabel("Teacher or School Manager").selectOption("70000000-0000-4000-8000-000000000004");
  await page.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByText("Direct conversation").first()).toBeVisible();
  await page.getByPlaceholder("Write a message…").fill("Student portal manager connection test");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Student portal manager connection test")).toBeVisible();
  const { client: managerClient } = await signIn("ci-manager@masterminds.test");
  const { data: managerConversation, error: managerConversationError } = await managerClient
    .from("school_conversations")
    .select("id")
    .eq("school_id", schoolId)
    .eq("student_membership_id", studentMembershipId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(managerConversationError).toBeNull();

  const managerReply = await managerClient.from("school_messages").insert({
    school_id: schoolId,
    conversation_id: managerConversation!.id,
    sender_membership_id: "70000000-0000-4000-8000-000000000004",
    body: "School Manager reply integration test",
  });
  expect(managerReply.error).toBeNull();
  await expect(page.getByText("School Manager reply integration test")).toBeVisible();

  const { client: studentClient } = await signIn();
  const { data: visibleReply, error: visibleReplyError } = await studentClient
    .from("school_messages")
    .select("id")
    .eq("school_id", schoolId)
    .eq("conversation_id", managerConversation!.id)
    .eq("body", "School Manager reply integration test");
  expect(visibleReplyError).toBeNull();
  expect(visibleReply).toHaveLength(1);

  await page.getByLabel("Teacher or School Manager").selectOption("70000000-0000-4000-8000-000000000002");
  await page.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByRole("button", { name: /CI Teacher/ })).toBeVisible();
  await page.getByPlaceholder("Write a message…").fill("Teacher conversation switching test");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Teacher conversation switching test")).toBeVisible();
  await expect(page.getByText("School Manager reply integration test")).toHaveCount(0);

  const { data: teacherConversation, error: teacherConversationError } = await studentClient
    .from("school_conversations")
    .select("id")
    .eq("school_id", schoolId)
    .eq("student_membership_id", studentMembershipId)
    .eq("subject_name", "CI Teacher · teacher")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();
  expect(teacherConversationError).toBeNull();

  const managerNonParticipantConversation = await managerClient.from("school_conversations").select("id")
    .eq("school_id", schoolId).eq("id", teacherConversation!.id);
  expect(managerNonParticipantConversation.error).toBeNull();
  expect(managerNonParticipantConversation.data ?? []).toHaveLength(0);

  const managerNonParticipantRead = await managerClient.from("school_messages").select("id")
    .eq("school_id", schoolId).eq("conversation_id", teacherConversation!.id);
  expect(managerNonParticipantRead.error).toBeNull();
  expect(managerNonParticipantRead.data ?? []).toHaveLength(0);

  const managerNonParticipantSend = await managerClient.from("school_messages").insert({
    school_id: schoolId,
    conversation_id: teacherConversation!.id,
    sender_membership_id: "70000000-0000-4000-8000-000000000004",
    body: "This manager is not a participant",
  });
  expect(managerNonParticipantSend.error).not.toBeNull();

  await page.getByRole("button", { name: "Direct conversation CI" }).last().click();
  await expect(page.getByText("School Manager reply integration test")).toBeVisible();
  await expect(page.getByText("Teacher conversation switching test")).toHaveCount(0);


  expect(pageErrors, "Unexpected browser errors in School Student desktop/tablet/mobile workspaces").toEqual([]);
});

test("student remains able to use the school portal when a school invoice is unpaid", async ({ page }) => {
  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });

  const { client } = await signIn("ci-manager@masterminds.test");
  const { data: invoice, error } = await client
    .from("school_student_invoices")
    .select("id,status,balance")
    .eq("school_id", schoolId)
    .eq("student_membership_id", studentMembershipId)
    .eq("invoice_number", "CI-2026-0001")
    .single();

  expect(error).toBeNull();
  expect(["unpaid", "partial"]).toContain(invoice?.status);
  expect(Number(invoice?.balance)).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible();
});

test("student cannot read another school's student membership", async () => {
  const { client } = await signIn();
  const { data, error } = await client
    .from("school_memberships")
    .select("id,school_id,user_id")
    .eq("id", otherSchoolStudentMembershipId);

  expect(error).toBeNull();
  expect(data ?? []).toHaveLength(0);
});

test("student is redirected away from Parent and School Finance portals", async ({ page }) => {
  await authenticatePage(page);
  for (const path of ["/school/parent", "/school/finance", "/school/teacher", "/school/manager", "/school/admin", "/school/super-admin", "/parent-dashboard", "/teacher", "/admin", "/finance", "/super-admin", "/root-control-portal-9xA7"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForURL((url) => url.pathname === "/", { timeout: 25_000 });
  }
});


test("student staff-contact RPC is scoped to the exact active student membership", async () => {
  const { client } = await signIn();
  const { data, error } = await client.rpc("school_student_school_contacts_for_membership", {
    p_student_membership_id: studentMembershipId,
  });

  expect(error).toBeNull();
  expect(data?.some((contact: any) => contact.contact_membership_id === "70000000-0000-4000-8000-000000000002" && contact.contact_role === "teacher")).toBe(true);
  expect(data?.some((contact: any) => contact.contact_membership_id === "70000000-0000-4000-8000-000000000004" && contact.contact_role === "manager")).toBe(true);

  const crossStudent = await client.rpc("school_student_school_contacts_for_membership", {
    p_student_membership_id: otherSchoolStudentMembershipId,
  });
  expect(crossStudent.error).not.toBeNull();
});

test("school quiz launch, submission, scoring and history are membership-bound", async ({ page }, testInfo) => {
  const quizTitle = `CI School Quiz ${Date.now()}`;
  const { client: teacherClient } = await signIn("ci-teacher@masterminds.test");
  const { data: quizId, error: createError } = await teacherClient.rpc("school_teacher_create_and_submit_quiz", {
    p_title: quizTitle,
    p_description: "Automated student quiz attempt integration test",
    p_section_id: "40000000-0000-4000-8000-000000000001",
    p_subject_name: "Mathematics",
    p_difficulty: "easy",
    p_time_limit: 1,
    p_questions: [{ question_text: "What is 2 + 2?", options: ["3", "4"], correct_answer: "4", points: 10 }],
  });
  expect(createError).toBeNull();
  expect(quizId).toBeTruthy();

  const { client: reviewerClient } = await signIn("ci-manager@masterminds.test");
  const review = await reviewerClient.rpc("school_review_quiz", {
    p_quiz_id: quizId,
    p_approved: true,
    p_feedback: "CI approved quiz fixture",
  });
  expect(review.error).toBeNull();
  expect(review.data).toBe(true);

  const { client: studentClient } = await signIn();
  const started = await studentClient.rpc("school_student_start_quiz_attempt", {
    p_student_membership_id: studentMembershipId,
    p_quiz_id: quizId,
  });
  expect(started.error).toBeNull();
  expect(started.data?.attempt_id).toBeTruthy();
  expect(started.data?.questions).toHaveLength(1);
  expect(started.data?.questions[0]?.options).toEqual(["3", "4"]);
  expect(JSON.stringify(started.data)).not.toContain("correct_answer");

  const submitted = await studentClient.rpc("school_student_submit_quiz_attempt", {
    p_attempt_id: started.data.attempt_id,
    p_answers: { [started.data.questions[0].id]: "4" },
  });
  expect(submitted.error).toBeNull();
  expect(Number(submitted.data?.percentage)).toBe(100);
  expect(submitted.data?.correct_answers).toBe(1);
  expect(submitted.data?.total_questions).toBe(1);

  const ownHistory = await studentClient.rpc("school_student_list_quiz_attempts", {
    p_student_membership_id: studentMembershipId,
  });
  expect(ownHistory.error).toBeNull();
  expect(ownHistory.data?.some((attempt: any) => attempt.attempt_id === started.data.attempt_id)).toBe(true);

  const crossEnrollmentHistory = await studentClient.rpc("school_student_list_quiz_attempts", {
    p_student_membership_id: otherSchoolStudentMembershipId,
  });
  expect(crossEnrollmentHistory.error).not.toBeNull();

  const crossEnrollmentStart = await studentClient.rpc("school_student_start_quiz_attempt", {
    p_student_membership_id: otherSchoolStudentMembershipId,
    p_quiz_id: quizId,
  });
  expect(crossEnrollmentStart.error).not.toBeNull();

  const replay = await studentClient.rpc("school_student_submit_quiz_attempt", {
    p_attempt_id: started.data.attempt_id,
    p_answers: { [started.data.questions[0].id]: "4" },
  });
  expect(replay.error).toBeNull();
  expect(replay.data?.already_submitted).toBe(true);

  // Exercise the actual Student Portal launch and scoring UI, not only the RPC contract.
  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "School Quizzes", testInfo.project.name === "mobile-chromium");
  await expect(page.getByRole("heading", { name: quizTitle, exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Start quiz" }).first().click();
  await expect(page.getByText("What is 2 + 2?")).toBeVisible();
  await page.getByRole("radio", { name: "4" }).check();
  await page.getByRole("button", { name: "Submit quiz" }).click();
  await expect(page.getByText("100%", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(quizTitle, { exact: true }).last()).toBeVisible();

  const firstHistoryPage = await studentClient.rpc("school_student_list_quiz_attempts_page", {
    p_student_membership_id: studentMembershipId, p_limit: 1, p_offset: 0,
  });
  const secondHistoryPage = await studentClient.rpc("school_student_list_quiz_attempts_page", {
    p_student_membership_id: studentMembershipId, p_limit: 1, p_offset: 1,
  });
  expect(firstHistoryPage.error).toBeNull();
  expect(secondHistoryPage.error).toBeNull();
  expect(firstHistoryPage.data).toHaveLength(1);
  expect(secondHistoryPage.data).toHaveLength(1);
  expect(firstHistoryPage.data?.[0]?.attempt_id).not.toBe(secondHistoryPage.data?.[0]?.attempt_id);
});


test("authenticated student reads every School Student data source through scoped RLS", async () => {
  const { client } = await signIn();
  const otherSchoolId = "20000000-0000-4000-8000-000000000002";

  const queries = await Promise.all([
    client.from("school_term_results").select("id,school_id,student_membership_id,status")
      .eq("school_id", schoolId).eq("student_membership_id", studentMembershipId).eq("status", "published"),
    client.from("school_attendance_records").select("id,school_id,student_membership_id,session_id")
      .eq("school_id", schoolId).eq("student_membership_id", studentMembershipId),
    client.from("school_behavior_reports").select("id,school_id,student_membership_id,status")
      .eq("school_id", schoolId).eq("student_membership_id", studentMembershipId).eq("status", "approved"),
    client.from("school_homework_assignments").select("id,school_id,section_id,status")
      .eq("school_id", schoolId).eq("section_id", "40000000-0000-4000-8000-000000000001").eq("status", "approved"),
    client.from("school_homework_submissions").select("id,school_id,student_membership_id")
      .eq("school_id", schoolId).eq("student_membership_id", studentMembershipId),
    client.from("library_books").select("id,school_id,school_section_id,school_review_status,status")
      .eq("school_id", schoolId).eq("school_section_id", "40000000-0000-4000-8000-000000000001")
      .eq("school_review_status", "approved").eq("status", "approved"),
    client.from("school_announcements").select("id,school_id,status,audience_type,title")
      .eq("school_id", schoolId).eq("status", "published").order("title", { ascending: true }),
    client.from("school_conversations").select("id,school_id,conversation_type,student_membership_id")
      .eq("school_id", schoolId),
  ]);

  const labels = [
    "published academic results", "attendance records", "approved behavior reports",
    "approved section homework", "student homework submissions", "approved library books",
    "published audience-matched announcements", "participant-scoped conversations",
  ];
  for (let index = 0; index < queries.length; index += 1) {
    expect(queries[index].error, `${labels[index]} must be readable through the authenticated student API`).toBeNull();
  }

  const [results, attendance, behavior, homework, submissions, books, announcements, conversations]: any[][] =
    queries.map((query) => query.data ?? []);

  for (const row of [...results, ...attendance, ...behavior, ...homework, ...submissions, ...books, ...announcements, ...conversations]) {
    expect(row.school_id).toBe(schoolId);
  }
  for (const row of [...results, ...attendance, ...behavior, ...submissions]) {
    expect(row.student_membership_id).toBe(studentMembershipId);
  }
  expect(results.every((row) => row.status === "published")).toBe(true);
  expect(behavior.every((row) => row.status === "approved")).toBe(true);
  expect(homework.every((row) => row.status === "approved")).toBe(true);
  expect(books.every((row) => row.school_review_status === "approved" && row.status === "approved")).toBe(true);
  expect(announcements.every((row) => row.status === "published")).toBe(true);
  const audienceFixtureTitles = announcements.map((row) => row.title).filter((title) => title.startsWith("CI audience "));
  expect(new Set(audienceFixtureTitles)).toEqual(new Set([
    "CI audience school", "CI audience grade 9", "CI audience section A", "CI audience students",
  ]));
  expect(announcements.some((row) => ["CI audience grade 8", "CI audience section B", "CI audience staff", "CI audience parents"].includes(row.title))).toBe(false);

  const managerAnnouncementTitle = `CI manager published grade notice ${Date.now()}`;
  const { client: managerClient } = await signIn("ci-manager@masterminds.test");
  const managerAnnouncement = await managerClient.from("school_announcements").insert({
    school_id: schoolId,
    title: managerAnnouncementTitle,
    body: "Published by the current School Manager for Grade 9.",
    audience_type: "grade",
    grade_label: "Grade 9",
    created_by_membership_id: "70000000-0000-4000-8000-000000000004",
    status: "published",
  });
  expect(managerAnnouncement.error).toBeNull();

  const visibleManagerAnnouncement = await client.from("school_announcements")
    .select("id,title,status").eq("school_id", schoolId).eq("title", managerAnnouncementTitle).single();
  expect(visibleManagerAnnouncement.error).toBeNull();
  expect(visibleManagerAnnouncement.data?.status).toBe("published");

  const { client: otherSchoolStudentClient } = await signIn("ci-other-school-student@masterminds.test");
  const hiddenManagerAnnouncement = await otherSchoolStudentClient.from("school_announcements")
    .select("id").eq("title", managerAnnouncementTitle);
  expect(hiddenManagerAnnouncement.error).toBeNull();
  expect(hiddenManagerAnnouncement.data ?? []).toHaveLength(0);

  const conversationIds = conversations.map((conversation) => conversation.id);
  if (conversationIds.length) {
    const { data: messages, error: messagesError } = await client.from("school_messages")
      .select("id,school_id,conversation_id,sender_membership_id")
      .eq("school_id", schoolId).in("conversation_id", conversationIds);
    expect(messagesError, "student can read messages only in visible conversations").toBeNull();
    expect((messages ?? []).every((message) => conversationIds.includes(message.conversation_id))).toBe(true);
    expect((messages ?? []).every((message) => message.school_id === schoolId)).toBe(true);
  }

  // A valid student session must not obtain rows from another school's datasets.
  const crossSchoolTables = [
    "school_term_results", "school_attendance_records", "school_behavior_reports",
    "school_homework_assignments", "school_homework_submissions", "library_books",
    "school_announcements", "school_conversations",
  ] as const;
  for (const table of crossSchoolTables) {
    const { data, error } = await (client as any).from(table).select("id").eq("school_id", otherSchoolId);
    expect(error, `${table} cross-school probe should be a normal RLS-filtered read`).toBeNull();
    expect(data ?? [], `${table} must hide another school's records`).toHaveLength(0);
  }
});


test("student completes homework submission with a private attachment", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const homeworkTitle = `CI Student attachment homework ${Date.now()}`;
  const { client: teacherClient } = await signIn("ci-teacher@masterminds.test");
  const created = await teacherClient.rpc("school_teacher_create_submit_homework", {
    p_section_id: "40000000-0000-4000-8000-000000000001",
    p_subject_name: "Mathematics",
    p_title: homeworkTitle,
    p_instructions: "Upload the requested PDF and submit your response.",
    p_due_at: new Date(Date.now() + 86_400_000).toISOString(),
    p_total_points: 10,
  });
  expect(created.error).toBeNull();
  expect(created.data).toBeTruthy();

  const { client: adminClient } = await signIn("ci-manager@masterminds.test");
  const reviewed = await adminClient.rpc("school_review_homework", {
    p_homework_id: created.data,
    p_approved: true,
    p_feedback: "CI approved attachment workflow",
  });
  expect(reviewed.error).toBeNull();

  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "Homework", testInfo.project.name === "mobile-chromium");
  const homeworkCard = page.locator("section.rounded-lg.border").filter({
    has: page.getByRole("heading", { name: homeworkTitle, exact: true }),
  });
  await expect(homeworkCard).toBeVisible({ timeout: 15_000 });
  await homeworkCard.getByPlaceholder("Write your homework response…").fill("My completed homework response.");
  await homeworkCard.locator('input[type="file"]').setInputFiles({
    name: "ci-homework.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\\nCI student attachment fixture\\n%%EOF"),
  });
  await homeworkCard.getByRole("button", { name: "Submit homework" }).click();
  await expect(homeworkCard.getByRole("button", { name: "Submitted — awaiting teacher", exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Homework submitted to your teacher.", { exact: true })).toBeVisible({ timeout: 10_000 });

  const { client: studentClient } = await signIn();
  await expect.poll(async () => {
    const { data } = await studentClient
      .from("school_homework_submissions")
      .select("id")
      .eq("homework_id", created.data)
      .eq("student_membership_id", studentMembershipId)
      .maybeSingle();
    return data?.id ?? null;
  }, { timeout: 15_000 }).not.toBeNull();
  const { data: submission, error: submissionError } = await studentClient
    .from("school_homework_submissions")
    .select("id,homework_id,student_membership_id,response_text,attachment_path,status")
    .eq("homework_id", created.data)
    .eq("student_membership_id", studentMembershipId)
    .single();
  expect(submissionError).toBeNull();
  expect(submission?.status).toBe("submitted");
  expect(submission?.response_text).toBe("My completed homework response.");
  expect(submission?.attachment_path).toContain(`${schoolId}/${created.data}/${studentMembershipId}/`);

  // A PDF response may be handled by Chromium's built-in viewer or download
  // pipeline, in which case the popup can remain at about:blank. Assert the
  // actual signed-object request initiated by the UI instead of viewer URL state.
  const attachmentPopupPromise = page.waitForEvent("popup");
  const signedObjectRequestPromise = page.context().waitForEvent("request", (request) =>
    request.url().includes("/storage/v1/object/sign/school-homework-attachments/"),
  );
  await homeworkCard.getByRole("button", { name: "View current attachment", exact: true }).click();
  const attachmentPopup = await attachmentPopupPromise;
  // Headless Chromium downloads application/pdf responses instead of rendering
  // its built-in PDF viewer. Verify the private signed object is delivered as a
  // download from the popup rather than asserting the popup's URL (which remains
  // about:blank when Chromium hands the response to its download manager).
  const attachmentDownload = await attachmentPopup.waitForEvent("download", { timeout: 20_000 });
  expect(attachmentDownload.suggestedFilename()).toMatch(/ci-homework\.pdf$/);
  await attachmentPopup.close();

  const ownSignedUrl = await studentClient.storage.from("school-homework-attachments").createSignedUrl(submission!.attachment_path, 60);
  expect(ownSignedUrl.error).toBeNull();
  expect(ownSignedUrl.data?.signedUrl).toBeTruthy();

  const { client: otherStudentClient } = await signIn("ci-other-school-student@masterminds.test");
  const otherSignedUrl = await otherStudentClient.storage.from("school-homework-attachments").createSignedUrl(submission!.attachment_path, 60);
  expect(otherSignedUrl.data?.signedUrl).toBeFalsy();
  expect(otherSignedUrl.error).not.toBeNull();
});



test("student can load older announcement history without duplicates", async ({ page }, testInfo) => {
  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "Announcements", testInfo.project.name === "mobile-chromium");
  const longHistoryRows = page.getByText(/^CI long history announcement /);
  const firstPageCount = await longHistoryRows.count();
  expect(firstPageCount).toBeGreaterThan(0);
  expect(firstPageCount).toBeLessThan(105);
  await page.getByRole("button", { name: "Load more announcements" }).click();
  await expect(longHistoryRows).toHaveCount(105, { timeout: 20_000 });
});


test("student can load older messages in their own direct conversation", async ({ page }, testInfo) => {
  const conversationSubject = `CI message history pagination ${randomUUID()}`;
  const { client: studentClient } = await signIn();
  const created = await studentClient.rpc("school_create_conversation", {
    p_school_id: schoolId,
    p_conversation_type: "direct",
    p_student_membership_id: studentMembershipId,
    p_participant_membership_ids: [studentMembershipId, "70000000-0000-4000-8000-000000000004"],
    p_subject_name: conversationSubject,
  });
  expect(created.error).toBeNull();
  expect(created.data).toBeTruthy();

  const { client: managerClient } = await signIn("ci-manager@masterminds.test");
  const inserted = await managerClient.from("school_messages").insert(
    Array.from({ length: 105 }, (_, index) => ({
      school_id: schoolId,
      conversation_id: created.data,
      sender_membership_id: "70000000-0000-4000-8000-000000000004",
      body: `CI history message ${String(index + 1).padStart(3, "0")}`,
    })),
  );
  expect(inserted.error).toBeNull();
  const { data: expectedOlderMessages, error: olderMessagesError } = await managerClient
    .from("school_messages")
    .select("body")
    .eq("school_id", schoolId)
    .eq("conversation_id", created.data)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(100, 104);
  expect(olderMessagesError).toBeNull();
  expect(expectedOlderMessages).toHaveLength(5);

  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "Messages", testInfo.project.name === "mobile-chromium");
  const conversationButton = page.getByRole("button").filter({ hasText: conversationSubject });
  await expect(conversationButton).toHaveCount(1);
  await conversationButton.click();
  const historyMessages = page.getByText(/^CI history message /);
  await expect(historyMessages).toHaveCount(100, { timeout: 20_000 });
  await page.getByRole("button", { name: "Load older messages" }).click();
  await expect(historyMessages).toHaveCount(105, { timeout: 20_000 });
  for (const message of expectedOlderMessages ?? []) {
    await expect(page.getByText(message.body, { exact: true })).toBeVisible();
  }
});


test("student sees real published results, attendance and behavior history across pages", async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === "mobile-chromium";
  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });

  await navigate(page, "My Results", mobile);
  await expect(page.getByText("CI Result Subject 001", { exact: true })).toBeVisible();
  const resultRows = page.locator("table tbody tr");
  await expect(resultRows).toHaveCount(100);
  await page.getByRole("button", { name: "Load more results" }).click();
  await expect(resultRows).toHaveCount(105);
  await expect(page.getByText("CI Result Subject 105", { exact: true })).toBeVisible();

  await navigate(page, "Attendance", mobile);
  const attendanceRows = page.locator("table tbody tr");
  await expect(attendanceRows).toHaveCount(100);
  await expect(page.getByText("CI attendance history 001", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Load more attendance" }).click();
  await expect(attendanceRows).toHaveCount(105);

  await navigate(page, "Behavior", mobile);
  const behaviorRows = page.getByText(/^CI behavior history /);
  await expect(behaviorRows).toHaveCount(100);
  await page.getByRole("button", { name: "Load more reports" }).click();
  await expect(behaviorRows).toHaveCount(105);
});


test("student library shows a real school-approved resource and opens its PDF", async ({ page }, testInfo) => {
  const resourceTitle = `CI Approved Mathematics Resource ${randomUUID()}`;
  const teacherUserId = "00000000-0000-4000-8000-000000000002";
  const pdfPath = `${teacherUserId}/ci-school-resource-${Date.now()}.pdf`;
  const { client: teacherClient } = await signIn("ci-teacher@masterminds.test");
  const uploaded = await teacherClient.storage.from("library-files").upload(
    pdfPath,
    Buffer.from("%PDF-1.4\\nCI school library fixture\\n%%EOF"),
    { contentType: "application/pdf", upsert: false },
  );
  expect(uploaded.error).toBeNull();

  const created = await teacherClient.from("library_books").insert({
    title: resourceTitle,
    author: "CI Teacher",
    subject: "Mathematics",
    description: "A real isolated school library resource for Student Portal verification.",
    pdf_path: pdfPath,
    uploader_id: teacherUserId,
    uploader_role: "teacher",
  }).select("id").single();
  expect(created.error).toBeNull();
  expect(created.data?.id).toBeTruthy();

  const submitted = await teacherClient.rpc("school_submit_library_book", {
    p_book_id: created.data.id,
    p_section_id: "40000000-0000-4000-8000-000000000001",
  });
  expect(submitted.error).toBeNull();

  const { client: extremeAdminClient } = await signIn("ci-manager@masterminds.test");
  const reviewed = await extremeAdminClient.rpc("school_review_library_book", {
    p_book_id: created.data.id,
    p_approved: true,
    p_feedback: "CI approved school resource",
  });
  expect(reviewed.error).toBeNull();
  expect(reviewed.data).toBe(true);

  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "Textbooks & Library", testInfo.project.name === "mobile-chromium");
  await expect(page.getByRole("heading", { name: resourceTitle, exact: true })).toBeVisible({ timeout: 20_000 });
  // The library-files bucket is intentionally private. Each approved book is
  // exposed through a short-lived signed URL, never a public object URL.
  // Scope to this resource card so retry-created fixtures cannot make the
  // "Open PDF" locator ambiguous.
  const resourceHeading = page.getByRole("heading", { name: resourceTitle, exact: true });
  const resourceCard = resourceHeading.locator("xpath=ancestor::section[1]");
  await expect(resourceCard).toHaveCount(1);
  const pdfLink = resourceCard.getByRole("link", { name: "Open PDF", exact: true });
  const pdfHref = await pdfLink.getAttribute("href");
  expect(pdfHref).toBeTruthy();
  expect(pdfHref).toContain("/storage/v1/object/sign/library-files/");
  expect(pdfHref).toContain(pdfPath);
  const expectedPdfUrl = new URL(pdfHref!);
  expect(expectedPdfUrl.searchParams.has("token")).toBe(true);

  // Chromium's headless PDF viewer can hand this fixture to the download
  // manager and keep the popup URL at about:blank. Observe the browser context
  // so the test verifies the actual signed object response regardless of PDF viewer.
  const pdfResponsePromise = page.context().waitForEvent("response", (response) => {
    const responseUrl = new URL(response.url());
    return responseUrl.pathname === expectedPdfUrl.pathname
      && responseUrl.searchParams.get("token") === expectedPdfUrl.searchParams.get("token");
  });
  await pdfLink.click();
  const pdfResponse = await pdfResponsePromise;
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");
});


test("student can load older approved homework assignments", async ({ page }, testInfo) => {
  await authenticatePage(page);
  await page.goto("/school/student", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Hello, CI Student/i })).toBeVisible({ timeout: 30_000 });
  await navigate(page, "Homework", testInfo.project.name === "mobile-chromium");
  const historyAssignments = page.getByText(/^CI Homework History /);
  const firstPageCount = await historyAssignments.count();
  expect(firstPageCount).toBeGreaterThan(0);
  expect(firstPageCount).toBeLessThan(105);
  await page.getByRole("button", { name: "Load more homework" }).click();
  await expect(historyAssignments).toHaveCount(105, { timeout: 20_000 });
});


test("school quiz attempts are membership-bound and never expose answer keys", async () => {
  const { client: teacherClient } = await signIn("ci-teacher@masterminds.test");
  const { data: quizId, error: createError } = await teacherClient.rpc("school_teacher_create_and_submit_quiz", {
    p_title: `CI School Quiz ${Date.now()}`,
    p_description: "Automated student quiz attempt integration test",
    p_section_id: "40000000-0000-4000-8000-000000000001",
    p_subject_name: "Mathematics",
    p_difficulty: "easy",
    p_time_limit: 1,
    p_questions: [{ question_text: "What is 2 + 2?", options: ["3", "4"], correct_answer: "4", points: 10 }],
  });
  expect(createError).toBeNull();
  expect(quizId).toBeTruthy();

  const { client: reviewerClient } = await signIn("ci-extreme-admin@masterminds.test");
  const review = await reviewerClient.rpc("school_review_quiz", {
    p_quiz_id: quizId,
    p_approved: true,
    p_feedback: "CI approved quiz fixture",
  });
  expect(review.error).toBeNull();
  expect(review.data).toBe(true);

  const { client: studentClient } = await signIn();
  const started = await studentClient.rpc("school_student_start_quiz_attempt", {
    p_student_membership_id: studentMembershipId,
    p_quiz_id: quizId,
  });
  expect(started.error).toBeNull();
  expect(started.data?.attempt_id).toBeTruthy();
  expect(started.data?.questions).toHaveLength(1);
  expect(started.data?.questions[0]?.options).toEqual(["3", "4"]);
  expect(JSON.stringify(started.data)).not.toContain("correct_answer");

  const submitted = await studentClient.rpc("school_student_submit_quiz_attempt", {
    p_attempt_id: started.data.attempt_id,
    p_answers: { [started.data.questions[0].id]: "4" },
  });
  expect(submitted.error).toBeNull();
  expect(Number(submitted.data?.percentage)).toBe(100);
  expect(submitted.data?.correct_answers).toBe(1);
  expect(submitted.data?.total_questions).toBe(1);

  const ownHistory = await studentClient.rpc("school_student_list_quiz_attempts", {
    p_student_membership_id: studentMembershipId,
  });
  expect(ownHistory.error).toBeNull();
  expect(ownHistory.data?.some((attempt: any) => attempt.attempt_id === started.data.attempt_id)).toBe(true);

  const crossEnrollmentHistory = await studentClient.rpc("school_student_list_quiz_attempts", {
    p_student_membership_id: otherSchoolStudentMembershipId,
  });
  expect(crossEnrollmentHistory.error).not.toBeNull();

  const crossEnrollmentStart = await studentClient.rpc("school_student_start_quiz_attempt", {
    p_student_membership_id: otherSchoolStudentMembershipId,
    p_quiz_id: quizId,
  });
  expect(crossEnrollmentStart.error).not.toBeNull();

  const replay = await studentClient.rpc("school_student_submit_quiz_attempt", {
    p_attempt_id: started.data.attempt_id,
    p_answers: { [started.data.questions[0].id]: "4" },
  });
  expect(replay.error).toBeNull();
  expect(replay.data?.already_submitted).toBe(true);
});


test("school students can open their school workspace from the shared student navigation", async ({ page }) => {
  await authenticatePage(page);
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 30_000 });

  const directSchoolEntry = page.getByRole("button", { name: "Go to School", exact: true })
    .or(page.getByRole("link", { name: /School workspace/i }))
    .or(page.getByRole("button", { name: "School", exact: true }))
    .or(page.getByRole("link", { name: "School", exact: true }));
  if (await directSchoolEntry.count() === 0) {
    await page.getByRole("button", { name: "More destinations" }).click();
  }

  await expect(
    page.getByRole("button", { name: "Go to School", exact: true })
      .or(page.getByRole("button", { name: "School workspace", exact: true }))
      .or(page.getByRole("link", { name: /School workspace/i }))
      .or(page.getByRole("button", { name: "School", exact: true }))
      .or(page.getByRole("link", { name: "School", exact: true })),
  ).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "Go to School", exact: true })
    .or(page.getByRole("button", { name: "School workspace", exact: true }))
    .or(page.getByRole("link", { name: /School workspace/i }))
    .or(page.getByRole("button", { name: "School", exact: true }))
    .or(page.getByRole("link", { name: "School", exact: true }))
    .click();
  await expect(page).toHaveURL(/\\/school\\/student/);
  await expect(page.getByRole("navigation", { name: "School learning sections" })).toBeVisible();
});
