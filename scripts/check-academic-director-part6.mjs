import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const component = read("src/components/school/AcademicDirectorQuestionBank.tsx");
const migration = read("supabase/migrations/20261129230000_academic_director_question_bank.sql");
const test = read("supabase/tests/academic_director_question_bank.test.sql");

const checks = [
  [portal.includes('id: "question_bank"') && portal.includes("<AcademicDirectorQuestionBank"), "Academic Director portal exposes question bank oversight"],
  [portal.includes('can("review_assessments")'), "Question bank navigation is permission-gated"],
  [component.includes("school_academic_director_question_bank") && component.includes("review_status"), "Question inventory uses the guarded RPC and shows approval status"],
  [component.includes("question_type_counts") && component.includes("difficulty_counts"), "Question sets expose composition summaries"],
  [component.includes("answer keys are not exposed") && component.includes("not an automatic quality score"), "UI explains privacy and quality-measurement limits"],
  [migration.includes("appointment.position = 'academic_director'") && migration.includes("review_assessments"), "Database requires active Academic Director assessment-review permission"],
  [migration.includes("quiz.school_id = p_school_id") && migration.includes("question_type_counts"), "Database aggregation is school-scoped and returns aggregate composition"],
  [migration.includes("NOT LIKE") === false && !migration.includes("correct_answer"), "Database function does not return answer keys"],
  [test.includes("plan(9)") && test.includes("anonymous users") && test.includes("answer keys"), "pgTAP covers access, scope and answer-key privacy"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 6 contract: ${checks.length} checks passed.`);
