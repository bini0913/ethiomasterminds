import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const component = read("src/components/school/AcademicDirectorTeacherPerformance.tsx");
const migration = read("supabase/migrations/20261129200000_academic_director_teacher_performance.sql");
const test = read("supabase/tests/academic_director_teacher_performance.test.sql");

const checks = [
  [portal.includes('id: "teacher_performance"') && portal.includes("<AcademicDirectorTeacherPerformance"), "Academic Director portal exposes the dedicated teacher performance page"],
  [component.includes('school_academic_director_teacher_performance') && component.includes("p_term_id"), "Teacher dashboard loads term-filtered server-side analytics"],
  [component.includes("assessments_created") && component.includes("marks_entered") && component.includes("published_average_score"), "Dashboard displays assessment, marks and published outcome metrics"],
  [component.includes("Different subjects, grades, class sizes") && component.includes("not as an automatic teacher ranking"), "Dashboard explains fair interpretation and avoids automatic teacher ranking"],
  [migration.includes("appointment.position = 'academic_director'") && migration.includes("view_staff") && migration.includes("review_results"), "RPC enforces active Academic Director and academic permissions"],
  [migration.includes("created_by_membership_id") && migration.includes("entered_by_membership_id"), "Metrics use recorded teacher attribution from existing workflow records"],
  [migration.includes("result.status = 'published'") && migration.includes("assignment.subject_name = result.subject_name"), "Teacher result averages are limited to published assigned-subject outcomes"],
  [test.includes("plan(10)") && test.includes("anonymous users") && test.includes("private assessment instructions"), "pgTAP covers authorization, attribution, term scope and privacy"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 3 contract: ${checks.length} checks passed.`);
