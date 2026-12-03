import fs from "node:fs";

const spec = fs.readFileSync("tests/e2e/school-teacher-workflows.spec.ts", "utf8");
const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const curriculum = fs.readFileSync("src/components/school/SchoolCurriculumWorkspace.tsx", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const requiredWorkflows = [
  "Overview", "My Classes", "Curriculum Delivery", "Assessments & Marks",
  "Questions & Quizzes", "Homework", "Textbooks & Notes", "Homeroom Attendance",
  "Behavior Reports", "Messages", "Assigned Tasks", "My Leave", "Student Progress",
];

const checks = [
  ["Integration E2E covers every School Teacher navigation workflow", requiredWorkflows.every((label) => spec.includes(`label: "${label}"`))],
  ["Integration E2E exercises desktop, tablet and mobile viewports", ["1440", "768", "390"].every((width) => spec.includes(`width: ${width}`))],
  ["Integration E2E reports unexpected runtime errors", spec.includes("pageErrors") && spec.includes("Unexpected browser errors across School Teacher")],
  ["Teacher fixtures authenticate through isolated local Supabase", spec.includes("ci-teacher@masterminds.test") && spec.includes("signInWithPassword")],
  ["Assignment-scope E2E confirms only the seeded assigned student and subject", spec.includes("CI Student") && spec.includes("Mathematics") && spec.includes("Grade 9 · A")],
  ["Subject-only teacher is not offered homeroom attendance submission", spec.includes("No homeroom section assigned") && spec.includes("Submit attendance")],
  ["Behavior and messaging recipients remain assignment/parent-link scoped", spec.includes("Linked parent contacts") && spec.includes("behaviorStudent") && spec.includes("messageStudent")],
  ["Progress values remain explicitly distinct from official school results", spec.includes("not official report-card averages or school-wide rankings")],
  ["Teacher portal does not expose leadership-only administration navigation", spec.includes("Teacher Assignments") && spec.includes("School Structure") && spec.includes("Results & Publication")],
  ["School Teacher nav retains its full workflow list", requiredWorkflows.every((label) => portal.includes(`label: "${label}"`))],
  ["Curriculum workspace explicitly binds teacher delivery to assigned subjects", curriculum.includes("teacherAssignments") && curriculum.includes("teacherSections") && curriculum.includes("My assigned curriculum units")],
  ["Part 11 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part11"] === "node scripts/check-school-teacher-part11.mjs"],
  ["Part 11 checker runs in signed-in portal reliability CI", workflow.includes("check:school-teacher-part11")],
  ["Part 11 integration and remaining live-release boundaries are documented", docs.includes("Part 11 — integration and release QA") && docs.includes("production-account review")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 11 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 11 integration contract passed.");
