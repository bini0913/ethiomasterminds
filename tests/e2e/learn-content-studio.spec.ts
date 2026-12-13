import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test, type Browser, type Page } from "@playwright/test";

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const testPassword = process.env.CI_TEST_PASSWORD ?? "Local-Only-Test-Password-2026!";

test.skip(!supabaseUrl || !supabaseKey, "Learn Content Studio browser tests require the isolated local Supabase CI environment.");
// This workflow mutates shared CI fixtures; do not retry against partially-created content.
test.describe.configure({ retries: 0 });

type SignedInPage = { page: Page; client: SupabaseClient; close: () => Promise<void> };

async function signedInPage(browser: Browser, email: string): Promise<SignedInPage> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const client = createClient(supabaseUrl!, supabaseKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: testPassword });
  if (error || !data.session) {
    await context.close();
    throw new Error(`Learn Content Studio CI sign-in failed for ${email}: ${error?.message ?? "No session returned"}`);
  }

  const storageKey = `sb-${new URL(supabaseUrl!).hostname.split(".")[0]}-auth-token`;
  await page.addInitScript(
    ({ key, session }) => window.localStorage.setItem(key, JSON.stringify(session)),
    { key: storageKey, session: data.session },
  );
  return { page, client, close: () => context.close() };
}

async function expectStudioReady(page: Page) {
  // UserContext resolves the Supabase session and authoritative role before
  // ProtectedRoute renders the Studio. Allow that async bootstrap to finish
  // instead of treating its temporary loading screen as a route failure.
  await expect(page.getByText("Verifying access...")).toHaveCount(0, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Content Studio" })).toBeVisible({ timeout: 20_000 });
}

function contentCard(page: Page, title: string) {
  return page.locator("div.rounded-xl.border.p-3").filter({ hasText: title }).first();
}

async function submitForReview(page: Page, title: string) {
  const card = contentCard(page, title);
  await expect(card).toBeVisible();
  const submitButton = card.getByRole("button", { name: "Submit for review", exact: true });
  if (await submitButton.count()) await submitButton.click();
  else await card.getByRole("button", { name: "Submit to Admin", exact: true }).click();
  await expect(card).toContainText("in review");
}

async function reviewAsTeacher(page: Page, title: string) {
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expectStudioReady(page);
  await page.getByRole("button", { name: "Review queue", exact: true }).click();
  const card = page.locator("div.rounded-xl.border.p-4").filter({ hasText: title }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Preview content", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Review preview: ${title}` })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close dialog", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await card.getByRole("button", { name: "Approve review", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Approve this review" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm approval", exact: true }).click();
  await expect(card).toContainText(/in review/i);
  await expect(card.getByRole("button", { name: "Mark approved", exact: true })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
}

async function rejectAsTeacher(page: Page, title: string) {
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expectStudioReady(page);
  await page.getByRole("button", { name: "Review queue", exact: true }).click();
  const card = page.locator("div.rounded-xl.border.p-4").filter({ hasText: title }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Reject this submission" })).toBeVisible();
  await page.getByLabel("Explain what needs attention (required)").fill("The source alignment is insufficient. Rework this submission before it is reviewed again.");
  await page.getByRole("button", { name: "Confirm rejection", exact: true }).click();
  await expect(page.getByText("The review queue is clear.")).toBeVisible();
}

async function approveLessonAsAdmin(page: Page, title: string) {
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expectStudioReady(page);
  await page.getByRole("button", { name: "Review queue", exact: true }).click();
  const card = page.locator("div.rounded-xl.border.p-4").filter({ hasText: title }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Preview content", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Review preview: ${title}` })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close dialog", exact: true }).click();
  await card.getByRole("button", { name: "Approve lesson", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Approve this review" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm approval", exact: true }).click();
  await expect(page.getByText("No lessons need a decision", { exact: true })).toBeVisible();
}

async function rejectLessonAsAdmin(page: Page, title: string) {
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expectStudioReady(page);
  await page.getByRole("button", { name: "Review queue", exact: true }).click();
  const card = page.locator("div.rounded-xl.border.p-4").filter({ hasText: title }).first();
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Preview content", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Review preview: ${title}` })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close dialog", exact: true }).click();
  await card.getByRole("button", { name: "Reject lesson", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Reject this submission" })).toBeVisible();
  await page.getByLabel("Explain what needs attention (required)").fill("Please clarify the main explanation and improve the source alignment before resubmission.");
  await page.getByRole("button", { name: "Confirm rejection", exact: true }).click();
  await expect(page.getByText("No lessons need a decision", { exact: true })).toBeVisible();
}

async function publishApprovedLessonAsAdmin(page: Page, title: string) {
  await page.getByRole("button", { name: "Lessons", exact: true }).click();
  const card = contentCard(page, title);
  await expect(card.getByRole("button", { name: "Publish", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(card).toContainText("published");
}

async function publishAsAdmin(page: Page, tab: string, title: string) {
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expectStudioReady(page);
  await page.getByRole("button", { name: tab, exact: true }).click();
  const card = contentCard(page, title);
  // A teacher review may already have advanced this non-lesson item to the
  // approved state. Only perform the Admin approval action when it is still
  // available; then continue with the separate publication step.
  const markApproved = card.getByRole("button", { name: "Mark approved", exact: true });
  if (await markApproved.count()) {
    await markApproved.click();
  }
  await expect(card.getByRole("button", { name: "Publish", exact: true })).toBeVisible({ timeout: 15_000 });
  await card.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(card).toContainText("published");
}

test("Super Admin and Extreme Admin can access Learn Content Studio governance", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Role access is checked once per CI database.");
  for (const email of ["ci-super-admin@masterminds.test", "ci-extreme-admin@masterminds.test"]) {
    const account = await signedInPage(browser, email);
    try {
      await account.page.goto("/learn/studio", { waitUntil: "domcontentloaded" });
      await expectStudioReady(account.page);
      await expect(account.page.getByRole("button", { name: "Curricula", exact: true })).toBeVisible();
    } finally {
      await account.close();
    }
  }
});

test("Learn Content Studio completes the author-review-publish lifecycle with role and responsive checks", async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Run the shared-database content lifecycle once; responsive widths are tested inside this scenario.");
  test.setTimeout(360_000);
  const pageErrors: string[] = [];
  const admin = await signedInPage(browser, "ci-admin@masterminds.test");
  const author = await signedInPage(browser, "ci-teacher@masterminds.test");
  const reviewer = await signedInPage(browser, "ci-academic-director@masterminds.test");
  const student = await signedInPage(browser, "ci-student@masterminds.test");

  try {
    for (const account of [admin, author, reviewer, student]) {
      account.page.on("pageerror", (error) => pageErrors.push(error.message));
    }

    console.log("LEARN_STUDIO_QA: role entry");
    // Role entry: administrators can govern curricula; teachers cannot create them.
    await admin.page.goto("/learn/studio", { waitUntil: "domcontentloaded" });
    await expectStudioReady(admin.page);
    await expect(admin.page.getByRole("button", { name: "Curricula", exact: true })).toBeVisible();

    await author.page.goto("/learn/studio", { waitUntil: "domcontentloaded" });
    await expectStudioReady(author.page);
    await expect(author.page.getByRole("button", { name: "Curricula", exact: true })).toHaveCount(0);

    await reviewer.page.goto("/learn/studio", { waitUntil: "domcontentloaded" });
    await expectStudioReady(reviewer.page);
    await expect(reviewer.page.getByRole("button", { name: "Review queue", exact: true })).toBeVisible();

    console.log("LEARN_STUDIO_QA: curriculum workflow");
    // The migration supplies the draft Oromia curriculum for this test. Review and
    // publish that fixture instead of creating a duplicate "oromia" code.
    await admin.page.getByRole("button", { name: "Curricula", exact: true }).click();
    await expect(contentCard(admin.page, "Oromia Curriculum")).toBeVisible();
    await submitForReview(admin.page, "Oromia Curriculum");
    await reviewAsTeacher(reviewer.page, "Oromia Curriculum");
    await publishAsAdmin(admin.page, "Curricula", "Oromia Curriculum");

    console.log("LEARN_STUDIO_QA: unit workflow");
    // A source-grounded unit must be verified before it can be approved and published.
    await admin.page.getByRole("button", { name: "Units", exact: true }).click();
    await admin.page.getByLabel("Curriculum").selectOption({ label: "Oromia Curriculum" });
    await admin.page.getByLabel("Subject").fill("Mathematics");
    await admin.page.getByLabel("Unit code").fill("U1");
    await admin.page.getByLabel("Unit title").fill("Learn QA Unit");
    await admin.page.getByLabel("Learning objectives (one per line)").fill("Explain the main mathematical idea");
    await admin.page.getByLabel("Textbook / source title").fill("Learn QA Textbook");
    await admin.page.getByLabel("Page / section reference").fill("Unit 1, pages 1–5");
    await admin.page.getByRole("button", { name: "Create draft", exact: true }).click();
    const unitCard = contentCard(admin.page, "Learn QA Unit");
    await expect(unitCard.getByRole("button", { name: "Verify source", exact: true })).toBeVisible();
    await unitCard.getByRole("button", { name: "Verify source", exact: true }).click();
    await expect(unitCard).toContainText("verified");
    await submitForReview(admin.page, "Learn QA Unit");
    await reviewAsTeacher(reviewer.page, "Learn QA Unit");
    await publishAsAdmin(admin.page, "Units", "Learn QA Unit");

    console.log("LEARN_STUDIO_QA: topic workflow");
    // Topic publication is also reviewed independently.
    await admin.page.getByRole("button", { name: "Topics", exact: true }).click();
    await admin.page.getByLabel("Parent unit").selectOption({ label: "Learn QA Unit · Grade 9" });
    await admin.page.getByLabel("Topic title").fill("Learn QA Topic");
    await admin.page.getByLabel("Sequence").fill("1");
    await admin.page.getByLabel("Textbook / source reference").fill("Pages 1–3");
    await admin.page.getByRole("button", { name: "Create draft", exact: true }).click();
    await submitForReview(admin.page, "Learn QA Topic");
    await reviewAsTeacher(reviewer.page, "Learn QA Topic");
    await publishAsAdmin(admin.page, "Topics", "Learn QA Topic");

    console.log("LEARN_STUDIO_QA: rejection and resubmission");
    // A rejected submission returns to an editable draft and must pass independent review again.
    await admin.page.getByRole("button", { name: "Topics", exact: true }).click();
    await admin.page.getByLabel("Parent unit").selectOption({ label: "Learn QA Unit · Grade 9" });
    await admin.page.getByLabel("Topic title").fill("Learn QA Rejection Topic");
    await admin.page.getByLabel("Sequence").fill("2");
    await admin.page.getByLabel("Textbook / source reference").fill("Pages 4–5");
    await admin.page.getByRole("button", { name: "Create draft", exact: true }).click();
    await submitForReview(admin.page, "Learn QA Rejection Topic");
    await rejectAsTeacher(reviewer.page, "Learn QA Rejection Topic");
    await admin.page.getByRole("button", { name: "Refresh", exact: true }).click();
    const rejectedDraft = contentCard(admin.page, "Learn QA Rejection Topic");
    await expect(rejectedDraft).toContainText("draft");
    await expect(rejectedDraft).toContainText("The source alignment is insufficient");
    await rejectedDraft.getByRole("button", { name: "Edit draft", exact: true }).click();
    await admin.page.getByLabel("Topic title").fill("Learn QA Resubmitted Topic");
    await admin.page.getByRole("button", { name: "Save draft", exact: true }).click();
    await submitForReview(admin.page, "Learn QA Resubmitted Topic");
    await reviewAsTeacher(reviewer.page, "Learn QA Resubmitted Topic");
    await publishAsAdmin(admin.page, "Topics", "Learn QA Resubmitted Topic");

    console.log("LEARN_STUDIO_QA: lesson file import");
    // A teacher imports a structured package. The curriculum metadata must match
    // the published Grade 9 Mathematics unit and topic before the draft is saved.
    await author.page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expectStudioReady(author.page);
    await author.page.getByRole("button", { name: "My lessons", exact: true }).click();
    await author.page.getByRole("button", { name: "Import lesson file", exact: true }).click();
    const lessonPackage = {
      format: "master-minds-lesson",
      version: 1,
      metadata: {
        gradeLevel: 9,
        subject: "Mathematics",
        unitCode: "U1",
        unitTitle: "Learn QA Unit",
        topicTitle: "Learn QA Topic",
        lessonTitle: "Learn QA Lesson",
        sequenceNumber: 1,
        learningObjectives: ["Solve a simple mathematical problem"],
        estimatedMinutes: 12,
        sourceReference: "Pages 2–4",
      },
      content: {
        schemaVersion: 2,
        format: "blocks",
        blocks: [
          { type: "heading", text: "The main idea" },
          { type: "paragraph", text: "A mathematical explanation prepared as part of the imported lesson." },
          {
            type: "question",
            prompt: "Which answer is correct?",
            options: [{ id: "A", text: "Correct answer" }, { id: "B", text: "Incorrect answer" }],
            answerKey: "A",
            explanation: "The first option follows the worked example.",
          },
        ],
      },
    };
    await author.page.getByLabel("Choose lesson file").setInputFiles({
      name: "learn-qa-lesson.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(lessonPackage)),
    });
    await expect(author.page.getByLabel("Lesson title")).toHaveValue("Learn QA Lesson");
    await expect(author.page.getByLabel("Parent topic")).not.toHaveValue("");
    await expect(author.page.getByLabel("Sequence")).toHaveValue("1");
    await expect(author.page.getByLabel("Estimated minutes")).toHaveValue("12");
    await expect(author.page.getByLabel("Learning objectives (one per line)")).toHaveValue("Solve a simple mathematical problem");
    await expect(author.page.getByLabel("Textbook / source reference")).toHaveValue("Pages 2–4");
    await author.page.getByRole("button", { name: "Create draft", exact: true }).click();
    await submitForReview(author.page, "Learn QA Lesson");
    const authorReviewCard = contentCard(author.page, "Learn QA Lesson");
    await expect(authorReviewCard.getByRole("button", { name: "Approve review", exact: true })).toHaveCount(0);
    await expect(authorReviewCard.getByRole("button", { name: "Preview content", exact: true })).toHaveCount(0);

    // A teacher's own submitted lesson belongs in My lessons as "Awaiting Admin",
    // never in the teacher's independent curriculum-review queue.
    await author.page.getByRole("button", { name: "Review queue", exact: true }).click();
    await expect(author.page.locator("div.rounded-xl.border.p-4").filter({ hasText: "Learn QA Lesson" })).toHaveCount(0);
    await author.page.getByRole("button", { name: "My lessons", exact: true }).click();
    await expect(contentCard(author.page, "Learn QA Lesson")).toBeVisible();

    console.log("LEARN_STUDIO_QA: request lesson revision");
    await rejectLessonAsAdmin(admin.page, "Learn QA Lesson");

    console.log("LEARN_STUDIO_QA: author revision");
    // The author sees actionable feedback, revises the draft and resubmits it.
    await author.page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expectStudioReady(author.page);
    const returnedDraft = contentCard(author.page, "Learn QA Lesson");
    await expect(returnedDraft).toContainText("Please clarify the main explanation");
    await returnedDraft.getByRole("button", { name: "Edit draft", exact: true }).click();
    await author.page.getByLabel("Heading text").fill("Revised main idea");
    await author.page.getByRole("button", { name: "Save draft", exact: true }).click();
    await submitForReview(author.page, "Learn QA Lesson");
    await approveLessonAsAdmin(admin.page, "Learn QA Lesson");
    await publishApprovedLessonAsAdmin(admin.page, "Learn QA Lesson");

    console.log("LEARN_STUDIO_QA: first publication");
    // Students receive only the published snapshot, not the new draft version.
    const firstPublished = await student.client
      .from("learn_published_lessons")
      .select("id,title")
      .eq("title", "Learn QA Lesson");
    expect(firstPublished.error).toBeNull();
    expect(firstPublished.data).toHaveLength(1);

    console.log("LEARN_STUDIO_QA: second version workflow");
    // Admin revision dialog preserves the live snapshot until the new version is reviewed.
    let lessonCard = contentCard(admin.page, "Learn QA Lesson");
    await lessonCard.getByRole("button", { name: "Create new version", exact: true }).click();
    await expect(admin.page.getByRole("heading", { name: "Create a new draft version?" })).toBeVisible();
    await expect(admin.page.getByText(/last published snapshot/)).toBeVisible();
    await admin.page.getByRole("button", { name: "Cancel", exact: true }).click();
    await lessonCard.getByRole("button", { name: "Create new version", exact: true }).click();
    await admin.page.getByRole("button", { name: "Create draft version", exact: true }).click();
    await expect(admin.page.getByLabel("Lesson title")).toHaveValue("Learn QA Lesson");
    await author.page.getByRole("button", { name: "Refresh", exact: true }).click();
    await expectStudioReady(author.page);
    await author.page.getByRole("button", { name: "My lessons", exact: true }).click();
    const authorRevision = contentCard(author.page, "Learn QA Lesson");
    await authorRevision.getByRole("button", { name: "Edit draft", exact: true }).click();
    await author.page.getByLabel("Lesson title").fill("Learn QA Lesson v2");
    await author.page.getByRole("button", { name: "Save draft", exact: true }).click();
    await submitForReview(author.page, "Learn QA Lesson v2");

    const liveSnapshotDuringRevision = await student.client
      .from("learn_published_lessons")
      .select("id,title")
      .eq("title", "Learn QA Lesson");
    const unpublishedRevision = await student.client
      .from("learn_published_lessons")
      .select("id,title")
      .eq("title", "Learn QA Lesson v2");
    expect(liveSnapshotDuringRevision.error).toBeNull();
    expect(liveSnapshotDuringRevision.data).toHaveLength(1);
    expect(unpublishedRevision.error).toBeNull();
    expect(unpublishedRevision.data).toHaveLength(0);

    await approveLessonAsAdmin(admin.page, "Learn QA Lesson v2");
    await publishApprovedLessonAsAdmin(admin.page, "Learn QA Lesson v2");

    // Archiving requires confirmation; cancelling leaves the published lesson live.
    lessonCard = contentCard(admin.page, "Learn QA Lesson v2");
    await lessonCard.getByRole("button", { name: "Archive", exact: true }).click();
    await expect(admin.page.getByRole("heading", { name: "Archive this content?" })).toBeVisible();
    await expect(admin.page.getByText(/version history will be retained/)).toBeVisible();
    await admin.page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(lessonCard).toContainText("published");

    console.log("LEARN_STUDIO_QA: sequential lesson fixture");
    // Add a second lesson in the same topic to prove that the road and server
    // both keep later lessons locked until the earlier lesson is completed.
    await author.page.getByRole("button", { name: "My lessons", exact: true }).click();
    await author.page.getByLabel("Parent topic").selectOption({ label: "Learn QA Topic" });
    await author.page.getByLabel("Lesson title").fill("Learn QA Lesson 2");
    await author.page.getByLabel("Sequence").fill("2");
    await author.page.getByLabel("Estimated minutes").fill("6");
    await author.page.getByLabel("Learning objectives (one per line)").fill("Explain the second step in the topic");
    await author.page.getByLabel("Textbook / source reference").fill("Pages 5–6");
    await author.page.getByRole("button", { name: "Heading", exact: true }).click();
    await author.page.getByLabel("Heading text").fill("Second lesson");
    await author.page.getByRole("button", { name: "Text", exact: true }).click();
    await author.page.getByRole("textbox", { name: "Text", exact: true }).fill("This lesson becomes available after the first lesson is completed.");
    await author.page.getByRole("button", { name: "Create draft", exact: true }).click();
    await submitForReview(author.page, "Learn QA Lesson 2");
    await approveLessonAsAdmin(admin.page, "Learn QA Lesson 2");
    await publishApprovedLessonAsAdmin(admin.page, "Learn QA Lesson 2");

    console.log("LEARN_STUDIO_QA: student visibility");
    // Students cannot enter the Content Studio and receive the new version only after publication.
    await student.page.goto("/learn/studio", { waitUntil: "domcontentloaded" });
    await student.page.waitForURL((url) => url.pathname === "/", { timeout: 25_000 });
    const { data: publishedLessons, error: publishedError } = await student.client
      .from("learn_published_lessons")
      .select("id,title")
      .eq("title", "Learn QA Lesson v2");
    expect(publishedError).toBeNull();
    expect(publishedLessons).toHaveLength(1);
    expect(publishedLessons?.[0].title).toBe("Learn QA Lesson v2");

    console.log("LEARN_STUDIO_QA: responsive widths");
    // Check the actual teacher authoring workspace at the six agreed responsive widths.
    for (const viewport of [
      { name: "small phone", width: 360, height: 800 },
      { name: "phone", width: 390, height: 844 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "small desktop", width: 1024, height: 900 },
      { name: "desktop", width: 1280, height: 900 },
      { name: "wide desktop", width: 1440, height: 1000 },
    ]) {
      await author.page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expectStudioReady(author.page);
      await expect.poll(
        () => author.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        { message: `${viewport.name} Content Studio should not overflow the viewport` },
      ).toBe(true);
    }


    console.log("LEARN_STUDENT_QA: published student journey");
    // Exercise the real student route using only the curriculum and lesson published above.
    // The student account is grade 9 with the Oromia curriculum and Mathematics selected.
    await student.page.setViewportSize({ width: 1440, height: 900 });
    await student.page.goto("/learn", { waitUntil: "domcontentloaded" });
    await expect(student.page.locator("h1").filter({ hasText: "Your subjects" })).toBeVisible();
    await student.page.locator(".learn-subject-card").filter({ hasText: "Mathematics" }).click();
    await expect(student.page.getByRole("heading", { name: "Mathematics", exact: true })).toBeVisible();
    await student.page.locator(".learn-unit-card").filter({ hasText: "Learn QA Unit" }).click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Unit", exact: true })).toBeVisible();
    await expect(student.page.getByRole("button", { name: /^1 Learn QA Topic$/ })).toBeVisible();

    // Verify the challenge is locked until the lesson is completed.
    const challengeNode = student.page.getByRole("button", { name: /Topic challenge — Locked/ });
    await expect(challengeNode).toBeVisible();
    const secondLessonNode = student.page.getByRole("button", { name: /Learn QA Lesson 2 — Locked/ });
    await expect(secondLessonNode).toBeVisible();
    const secondLesson = await student.client
      .from("learn_published_lessons")
      .select("id")
      .eq("title", "Learn QA Lesson 2")
      .single();
    expect(secondLesson.error).toBeNull();
    expect(secondLesson.data?.id).toBeTruthy();

    // A direct URL must not bypass the visual lock on the second lesson.
    await student.page.goto(`/learn/lesson/${secondLesson.data!.id}`, { waitUntil: "domcontentloaded" });
    await expect(student.page.getByRole("heading", { name: "Learn QA Unit", exact: true })).toBeVisible({ timeout: 20_000 });

    // Check the learning road at phone, tablet and desktop widths before entering the lesson.
    for (const viewport of [
      { name: "phone", width: 390, height: 844 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "desktop", width: 1440, height: 900 },
    ]) {
      await student.page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(student.page.getByRole("button", { name: /Learn QA Lesson v2 —/ })).toBeVisible();
      await expect.poll(
        () => student.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        { message: `${viewport.name} student learning road should not overflow the viewport` },
      ).toBe(true);
    }

    // Open the lesson, advance once, leave, and confirm that the next visit resumes at the saved block.
    await student.page.getByRole("button", { name: /Learn QA Lesson v2 —/ }).click();
    const roadLessonStart = student.page.getByRole("button", { name: "Start lesson", exact: true });
    await expect(roadLessonStart).toBeVisible();
    await roadLessonStart.click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Lesson v2", exact: true })).toBeVisible();
    // The road action opens the lesson overview; start the actual lesson from there.
    await student.page.getByRole("button", { name: "Start lesson", exact: true }).click();
    await expect(student.page.getByText("Revised main idea", { exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Which answer is correct?" })).toBeVisible();
    await student.page.getByRole("button", { name: "Close lesson" }).click();
    await expect(student.page.getByRole("heading", { name: "Leave this lesson?" })).toBeVisible();
    await student.page.getByRole("button", { name: "Leave lesson", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Unit", exact: true })).toBeVisible();

    // Reopen the same node: saved progress should resume at the unanswered question, not the first block.
    await student.page.getByRole("button", { name: /Learn QA Lesson v2 —/ }).click();
    await student.page.getByRole("button", { name: "Start lesson", exact: true }).click();
    // Reopening a partially completed lesson resumes directly at the unanswered question.
    await expect(student.page.getByRole("heading", { name: "Which answer is correct?" })).toBeVisible();
    await student.page.getByRole("radio", { name: /Correct answer/ }).click();
    await student.page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(student.page.getByText("Excellent!", { exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Finish lesson", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Lesson complete!", exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Back to learning road", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Unit", exact: true })).toBeVisible();

    // The second lesson becomes the next available step only after lesson one is complete.
    await expect(student.page.getByRole("button", { name: /Learn QA Lesson 2 — Up next/ })).toBeVisible();
    await student.page.getByRole("button", { name: /Learn QA Lesson 2 — Up next/ }).click();
    await expect(student.page.getByRole("button", { name: "Start lesson", exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Start lesson", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Lesson 2", exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Start lesson", exact: true }).click();
    await expect(student.page.getByText("Second lesson", { exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(student.page.getByText("This lesson becomes available after the first lesson is completed.", { exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Finish lesson", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Lesson complete!", exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "Back to learning road", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Learn QA Unit", exact: true })).toBeVisible();

    // The challenge becomes available only after every lesson in this topic is complete.
    // On desktop, selecting a road node opens its detail popover; the explicit
    // Start challenge action inside that popover navigates to the challenge intro.
    await student.page.getByRole("button", { name: /Topic challenge — Ready to learn/ }).click();
    const challengeDetails = student.page.getByRole("group").filter({ hasText: "Topic challenge" });
    await expect(challengeDetails).toBeVisible();
    await challengeDetails.getByRole("button", { name: "Start challenge", exact: true }).click();
    await expect(student.page).toHaveURL(/\/learn\/lesson\/[^?]+\?mode=challenge&topicId=/);
    await expect(student.page.locator(".learn-boss-intro")).toBeVisible();
    await student.page.getByRole("button", { name: "Start challenge", exact: true }).click();
    await expect(student.page.locator(".learn-boss-intro")).toHaveCount(0);
    try {
      await expect(student.page.getByRole("heading", { name: "Which answer is correct?" })).toBeVisible({ timeout: 15_000 });
    } catch (error) {
      console.error("LEARN_BOSS_CHALLENGE_START_DIAGNOSTICS", {
        url: student.page.url(),
        body: (await student.page.locator("body").innerText()).slice(0, 5000),
        challengeIntroCount: await student.page.locator(".learn-boss-intro").count(),
        lessonContent: await student.page.locator(".learn-lesson-content").innerText().catch(() => ""),
      });
      throw error;
    }
    await student.page.getByRole("radio", { name: /Correct answer/ }).click();
    await student.page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(student.page.getByText("Excellent!", { exact: true })).toBeVisible();
    await student.page.getByRole("button", { name: "See results", exact: true }).click();
    await expect(student.page.getByRole("heading", { name: "Boss Challenge finished", exact: true })).toBeVisible();

    // Confirm the server persisted completion and kept challenge evidence separate from lesson evidence.
    const savedProgress = await student.client
      .from("learn_student_lesson_progress")
      .select("completed,current_block,lesson_version")
      .eq("lesson_id", (await student.client.from("learn_published_lessons").select("id").eq("title", "Learn QA Lesson v2").single()).data!.id)
      .eq("completed", true);
    expect(savedProgress.error).toBeNull();
    expect(savedProgress.data?.length).toBeGreaterThan(0);
    const challengeAttempts = await student.client
      .from("learn_student_lesson_attempts")
      .select("attempt_context,is_correct")
      .eq("attempt_context", "challenge");
    expect(challengeAttempts.error).toBeNull();
    expect(challengeAttempts.data?.length).toBeGreaterThan(0);

    console.log("LEARN_STUDENT_QA: student responsive widths");
    for (const viewport of [
      { name: "small phone", width: 360, height: 800 },
      { name: "phone", width: 390, height: 844 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "small desktop", width: 1024, height: 900 },
      { name: "desktop", width: 1280, height: 900 },
      { name: "wide desktop", width: 1440, height: 1000 },
    ]) {
      await student.page.setViewportSize({ width: viewport.width, height: viewport.height });
      await expect(student.page.getByRole("heading", { name: "Boss Challenge finished", exact: true })).toBeVisible();
      await expect.poll(
        () => student.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        { message: `${viewport.name} student completion screen should not overflow the viewport` },
      ).toBe(true);
    }

    expect(pageErrors, "Content Studio must not produce browser runtime errors across its role workflows").toEqual([]);
  } finally {
    await Promise.all([admin.close(), author.close(), reviewer.close(), student.close()]);
  }
});
