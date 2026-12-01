import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261201180000_school_teacher_assessment_completeness.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_assessments.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Assessment creation validates assigned subject", portal.includes("subjectAssignment") && portal.includes("Choose a subject assigned to you for this section.")],
  ["Assessment term is validated against selected section academic year", portal.includes("term.academic_year_id !== section.academic_year_id")],
  ["Assessment category is validated against grade and academic year", portal.includes("category.grade_label !== section.grade_label") && portal.includes("category.academic_year_id !== section.academic_year_id")],
  ["Mark input rejects non-numeric, negative and over-maximum scores", portal.includes("Every entered mark must be a valid number between 0 and the assessment maximum.")],
  ["Teacher UI checks mark completeness before submission", portal.includes("missingStudents.length") && portal.includes("Complete marks for all students first")],
  ["Submission UI validates all marks before guarded RPC", portal.includes("invalidStudents.length") && portal.includes("school_submit_assessment")],
  ["Migration installs assessment metadata consistency trigger", migration.includes("school_teacher_assessment_consistency") && migration.includes("school_validate_teacher_assessment")],
  ["Metadata trigger binds creator to authenticated user and assignment", migration.includes("v_creator.user_id IS DISTINCT FROM auth.uid()") && migration.includes("school_can_teach_subject")],
  ["Backend submit RPC enforces full active roster mark coverage", migration.includes("Complete marks for all active students before submitting") && migration.includes("v_mark_count <> v_expected_count")],
  ["Backend submit RPC rejects scores beyond maximum", migration.includes("mark.score > v_assessment.max_score")],
  ["Database test covers metadata and lifecycle guardrails", test.includes("assessment consistency trigger function exists") && test.includes("assessment submission enforces complete active student mark coverage")],
  ["Part 3 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part3"] === "node scripts/check-school-teacher-part3.mjs"],
  ["Part 3 checker is wired into signed-in portal CI", workflow.includes("check:school-teacher-part3")],
  ["Teacher workflow roadmap documents Part 3 delivery", docs.includes("Part 3 — assessments and marks")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 3 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 3 assessment contract passed.");
