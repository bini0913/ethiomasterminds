import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../src/App.tsx");
const page = read("../src/pages/LearnContentStudioPage.tsx");
const builder = read("../src/components/learn/LessonBlockBuilder.tsx");
const migration = read("../supabase/migrations/20261130110000_learn_curriculum_foundation.sql");
const publicationMigration = read("../supabase/migrations/20261130120000_learn_published_content_snapshots.sql");
const publicationAccessMigration = read("../supabase/migrations/20261130130000_learn_publication_access_hardening.sql");
const lessonContract = read("../docs/learn-lesson-content-contract-v2.md");
const lessonImport = read("../src/lib/learnLessonImport.ts");
const lessonImportContract = read("../docs/learn-lesson-import-package.md");
const lessonImportTemplate = read("../public/templates/master-minds-lesson-template.json");
const lifecycleTest = read("../supabase/tests/learn_content_studio_role_lifecycle.test.sql");

assert.ok(app.includes('path="/learn/studio"'), "Content Studio must have a route");
assert.ok(app.includes('allowedRoles={["teacher", "admin", "super_admin", "extreme_admin"]}'), "Content Studio must be limited to authorized content roles");
for (const table of ["learn_curricula", "learn_units", "learn_topics", "learn_lessons"]) {
  assert.ok(page.includes(`db.from("${table}")`) || page.includes(`TABLES[`), `Content Studio must support ${table}`);
}
assert.ok(page.includes('from("learn_content_reviews")'), "Content Studio must record review decisions");
assert.ok(page.includes('from("learn_content_revisions")'), "Content Studio must display version history");
assert.ok(page.includes("row.created_by === user?.id"), "Authors must not review their own content");
assert.ok(page.includes('source_verification: "verified"'), "Only the admin workflow should verify unit sources");
assert.ok(page.includes('status: "draft"'), "New content must begin as a draft");
assert.ok(page.includes('schemaVersion: 2, format: "blocks", blocks:'), "Lesson authoring must use the structured V2 content contract");
assert.ok(builder.includes("next.findIndex((option) => option.id === block.answerKey)") && builder.includes("const relabelled = next.map((option, i) => ({ ...option, id: LETTERS[i] }))"), "Removing or reordering answer options must preserve the selected correct option");
assert.ok(builder.includes("function isBlock(value: unknown): value is Block") && builder.includes("blocks.every(isBlock)"), "The visual editor must reject malformed or unsupported block objects before rendering");
assert.ok(builder.includes("candidate.options.every((option) =>") && builder.includes("candidate.options.some((option) =>"), "Question blocks must have well-formed options and a matching answer key before entering visual mode");
assert.ok(builder.includes('<Label htmlFor={fieldId}') && builder.includes('<Input id={fieldId}') && builder.includes('<Textarea id={fieldId}'), "Every visual block text field must have a programmatically associated label");
assert.ok(migration.includes("Authors cannot review their own content"), "Database must enforce independent review");
assert.ok(migration.includes("A teacher approval for the current version is required"), "Database must enforce approval before publishing");
assert.ok(migration.includes("Only an administrator can verify a curriculum source"), "Database must enforce source verification permissions");
assert.ok(publicationMigration.includes("CREATE TABLE public.learn_content_publications"), "Published versions must be preserved as immutable snapshots");
assert.ok(publicationMigration.includes("CREATE OR REPLACE VIEW public.learn_published_lessons"), "Student lesson content must read from published snapshots");
assert.ok(publicationMigration.includes("security_invoker = true"), "Initial publication views must explicitly declare their original invoker mode");
assert.ok(publicationAccessMigration.includes("REVOKE ALL ON TABLE public.learn_content_publications"), "Raw publication snapshots must not be directly readable");
assert.ok(publicationAccessMigration.includes("ALTER VIEW public.learn_published_lessons SET (security_invoker = false)"), "Student access must be limited to the curated published view projection");
assert.ok(publicationAccessMigration.includes("TO authenticated"), "Only authenticated users may read published content views");
assert.ok(publicationMigration.includes("Published content is immutable"), "Published content must require a draft revision before editing");
assert.ok(publicationMigration.includes("learn_validate_content_submission"), "Database must enforce lesson completeness before review");
assert.ok(lessonContract.includes('"schemaVersion": 2'), "Structured lesson content schema must be documented");
assert.ok(page.includes("Students will continue seeing the last published snapshot"), "Published content revisions must not remove the live student version");
assert.ok(page.includes("at least one learning objective"), "The editor must require learning objectives for units and lessons");
assert.ok(page.includes("const [editingVersion, setEditingVersion] = useState<number | null>(null)"), "Draft editing must retain the version opened by the author");
assert.ok(page.includes('.eq("version", editingVersion)'), "Draft updates must use optimistic version matching");
assert.ok((page.match(/\.eq\("version", row\.version\)/g) || []).length >= 3, "Status, revision and source-verification writes must reject stale versions");
assert.ok(page.includes("This content changed or is no longer editable"), "A zero-row draft update must not report false success");
assert.ok(page.includes("This item changed in another session"), "Concurrent workflow changes must ask the user to refresh");
assert.ok(page.includes("Preview content") && page.includes("<ReviewPreview"), "Independent reviewers and administrators must be able to open a read-only review preview");
assert.ok(page.includes("function ReviewPreview") && page.includes("function ReviewBlock"), "Review preview must render metadata, objectives, source references and structured lesson blocks");
assert.ok(page.includes("Correct answer") && page.includes("Explanation:"), "Review preview must expose answer keys and explanations to authorized reviewers");
assert.ok(page.includes("This preview does not change the submitted content"), "Review preview must be read-only and preserve workflow state");
assert.ok(page.includes("openReviewDecision") && page.includes("reviewDecision") && page.includes("Confirm approval"), "Teacher review decisions must use an explicit in-app confirmation dialog");
assert.ok(page.includes("Approve lesson") && page.includes("Reject lesson") && page.includes("Submit to Admin"), "Lesson submissions must be approved or rejected by Admin after teacher submission");
assert.ok(page.includes('type === "lesson" ? isAdmin : isTeacher'), "Lesson review controls must be administrator-only while other content keeps teacher review");
assert.ok(page.includes('label: "My lessons"') && page.includes("Create lesson"), "Teacher workspace must focus on creating and tracking their own lessons");
assert.ok(page.includes("Admin approval queue") && page.includes("Curriculum review queue"), "Admin lesson approvals must be separated from non-lesson teacher reviews");

assert.ok(page.includes('const adminLessonQueue = lessons.filter((item) => item.status === "in_review")'), "Admin approval queue must contain lesson submissions only");
assert.ok(page.includes('item.entity_type !== "lesson" && item.created_by !== user?.id'), "Teacher review queue must exclude lessons and the current teacher's own submissions");
assert.ok(page.includes('const readyToPublishLessons = lessons.filter((item) => item.status === "approved")'), "Admin must have a separate approved-to-publish queue");
assert.ok(page.includes("adminLessonQueue.map") && page.includes("readyToPublishLessons.map") && page.includes("teacherCurriculumQueue.map"), "Teacher and Admin must have distinct role-aware queue panels");
assert.ok(page.includes("contentSearch") && page.includes("statusFilter") && page.includes("Search by lesson, topic, subject or grade"), "Content libraries must support contextual search and status filtering");
assert.ok(page.includes("parseLessonImportFile") && page.includes("handleImportFile"), "Content Studio must import prepared lesson files into the existing lesson editor");
assert.ok(page.includes("Import lesson file") && page.includes("learn-lesson-import-file"), "Teacher and Admin workspaces must expose an accessible lesson file import action");
assert.ok(page.includes("Submit to Admin") && page.includes("Import a lesson file"), "Imported lessons must continue through the normal draft and Admin review workflow");
assert.ok(page.includes("Download lesson package template"), "The import dialog must provide the official package template");
assert.ok(lessonImport.includes('parsed.format !== "master-minds-lesson"') && lessonImport.includes("validateBlocks"), "The importer must validate the package contract and supported lesson blocks");
assert.ok(lessonImport.includes("MAX_FILE_BYTES") && lessonImport.includes("MAX_BLOCKS") && lessonImport.includes("answerKey"), "The importer must enforce file, block and answer-key validation");
assert.ok(lessonImport.includes('["json", "md", "markdown", "txt"]'), "The importer must explicitly limit supported file extensions");
assert.ok(lessonImportContract.includes('"format": "master-minds-lesson"') && lessonImportContract.includes("PDF and Word documents are not automatically parsed"), "The import contract must document its format and current file limitations");
assert.ok(lessonImportTemplate.includes('"schemaVersion": 2') && lessonImportTemplate.includes('"answerKey"'), "The downloadable import template must use the current structured lesson schema");

assert.ok(page.includes("contentContextFor") && page.includes("Updated") && page.includes("Version"), "Content cards must expose curriculum context, version and recency");
assert.ok(page.includes("Submitted lessons are read-only during Admin review") && page.includes('type !== "lesson" && row.status === "in_review"'), "Admin must not edit a lesson submitted for approval");
assert.ok(page.includes("needs a teacher author assigned before Admin can approve or reject it") && page.includes("row.status === \"in_review\" && row.created_by"), "Admin decisions must not be offered for unassigned lesson authors");
assert.ok(page.includes('aria-current={active ? "page" : undefined}') && !page.includes('role="tablist"'), "Section navigation must retain native, accessible button semantics");
assert.ok(page.includes("Create clear, engaging lessons") || page.includes("Build clear, engaging lessons"), "Teacher landing page must explain the lesson-authoring task");


assert.ok(page.includes("Explain what needs attention (required)") && page.includes("Send revision request"), "Revision requests and rejections must collect actionable written feedback");
assert.ok(page.includes("savingReview") && page.includes("disabled={savingReview}"), "Review submission must prevent duplicate actions while saving");
assert.ok(lifecycleTest.includes("learn-qa-admin@example.test") && lifecycleTest.includes("learn-qa-author@example.test") && lifecycleTest.includes("learn-qa-reviewer@example.test") && lifecycleTest.includes("learn-qa-student@example.test"), "Database lifecycle test must use isolated admin, author, reviewer and student identities");
assert.ok(lifecycleTest.includes("Only an administrator can approve or reject lessons") && lifecycleTest.includes("rejected") && lifecycleTest.includes("archived"), "Database lifecycle test must cover self-review rejection, revision requests and archival");
assert.ok(lifecycleTest.includes("learn_published_lessons") && lifecycleTest.includes("immutable history"), "Database lifecycle test must verify student publication snapshots and retained history");
assert.ok(lifecycleTest.includes("SELECT plan(20)"), "Role lifecycle test must declare its complete assertion count");
assert.ok(lifecycleTest.includes("author teacher cannot directly approve") && lifecycleTest.includes("author teacher cannot directly publish"), "Author teachers must not be able to approve or publish their own content");
assert.ok(lifecycleTest.includes("teacher reviewer cannot approve or reject a lesson") && lifecycleTest.includes("student cannot create curriculum content"), "Reviewers and students must be limited to their permitted actions");


assert.ok(page.includes('pendingAction') && page.includes('Create a new draft version?'), "Revision creation must use an explicit in-app confirmation dialog");
assert.ok(page.includes('Archive this content?') && page.includes('Archive content'), "Archiving must use an explicit in-app confirmation dialog");
assert.ok(!page.includes("window.confirm"), "Content Studio must not rely on browser-native confirmation popups");
const browserWorkflowTest = read("../tests/e2e/learn-content-studio.spec.ts");
assert.ok(browserWorkflowTest.includes("learn/studio") && browserWorkflowTest.includes("Review queue"), "Content Studio must have an authenticated browser workflow test");
assert.ok(browserWorkflowTest.includes("LEARN_STUDIO_QA: lesson file import") && browserWorkflowTest.includes("setInputFiles") && browserWorkflowTest.includes('format: "master-minds-lesson"'), "Browser QA must import a real structured lesson package through the teacher workflow");
assert.ok(browserWorkflowTest.includes('page.getByText("No lessons need a decision", { exact: true })'), "Admin lesson approval and rejection tests must assert the Admin-specific empty queue state");
assert.ok(browserWorkflowTest.includes("ci-teacher@masterminds.test") && browserWorkflowTest.includes("ci-academic-director@masterminds.test") && browserWorkflowTest.includes("ci-admin@masterminds.test") && browserWorkflowTest.includes("ci-student@masterminds.test"), "Browser workflow must exercise separate author, reviewer, admin and student accounts");
assert.ok(browserWorkflowTest.includes("1440") && browserWorkflowTest.includes("768") && browserWorkflowTest.includes("390"), "Content Studio browser QA must cover desktop, tablet and mobile viewports");

console.log("Learn Content Studio checks passed.");
