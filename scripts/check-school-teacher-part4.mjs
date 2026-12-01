import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261201220000_school_teacher_atomic_quiz_authoring.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_atomic_quiz_authoring.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Teacher quiz authoring calls atomic server RPC", portal.includes("school_teacher_create_and_submit_quiz") && !portal.includes('db.from("quizzes").insert({') && !portal.includes('db.from("questions").insert(questionRows)')],
  ["UI bounds title, duration, and question count", portal.includes("quizTitle.trim().length > 160") && portal.includes("timeLimit > 240") && portal.includes("quizQuestions.length > 40")],
  ["UI validates unique options, answer membership, and points", portal.includes("new Set(options).size !== options.length") && portal.includes("!options.includes(correct)") && portal.includes("Number(question.points) > 100")],
  ["RPC requires active membership and matching subject assignment", migration.includes("membership.user_id = v_user_id") && migration.includes("assignment.assignment_kind = 'subject'") && migration.includes("membership.status = 'active'")],
  ["RPC enforces question-submission suspension", migration.includes("question_submission_suspended") && migration.includes("Question submissions are suspended")],
  ["RPC validates options, answer membership, and points", migration.includes("must have 2 to 4 options") && migration.includes("correct answer must match one of its options") && migration.includes("points must be between 1 and 100")],
  ["Quiz and question creation are in one transaction-safe RPC", migration.includes("INSERT INTO public.quizzes") && migration.includes("INSERT INTO public.questions") && migration.includes("RETURNS uuid")],
  ["Quiz is submitted for review and remains unpublished", migration.includes("school_review_status = 'pending'") && migration.includes("is_approved = false") && migration.includes("is_public = false")],
  ["Quiz provenance is teacher-authored", migration.includes("'teacher_authored'")],
  ["Database test covers RPC privileges and guardrails", test.includes("authenticated can invoke the quiz authoring RPC") && test.includes("RPC enforces backend question-submission suspension") && test.includes("RPC validates correct answer membership")],
  ["Part 4 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part4"] === "node scripts/check-school-teacher-part4.mjs"],
  ["Part 4 checker is wired into signed-in portal CI", workflow.includes("check:school-teacher-part4")],
  ["Teacher roadmap documents atomic quiz authoring", docs.includes("Part 4 — questions and quizzes") && docs.includes("atomic server-side quiz authoring RPC")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 4 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 4 quiz authoring contract passed.");
