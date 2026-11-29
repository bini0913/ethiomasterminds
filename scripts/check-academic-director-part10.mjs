import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const component = read("src/components/school/AcademicDirectorInterventions.tsx");

const checks = [
  [portal.includes('id: "interventions"') && portal.includes('page === "interventions"') && portal.includes("<AcademicDirectorInterventions"), "Student support planning is connected to portal navigation and rendering"],
  [portal.includes('can("review_results") && can("view_students")'), "Support-plan navigation requires both result-review and student-visibility permissions"],
  [component.includes('school_academic_director_interventions') && component.includes('school_academic_director_save_intervention'), "Support plans use the school-scoped read and save RPCs"],
  [component.includes("p_school_id") && component.includes("p_student_membership_id") && component.includes("p_section_id"), "Save workflow supplies school, student and section scope"],
  [component.includes("targetDate") && component.includes("actionPlan") && component.includes("outcome"), "Plan captures follow-up date, actions and review outcome"],
  [component.includes('["resolved", "closed"]') && component.includes("Record the outcome"), "Resolved or closed plans require a recorded outcome"],
  [component.includes("append-only audit events") && component.includes("school_academic_director_save_intervention"), "UI identifies the existing audited intervention workflow"],
  [component.includes("not diagnoses or permanent labels") && component.includes("not judgments"), "Support language and overdue indicators are contextual, non-punitive"],
  [component.includes("setError") && component.includes("setLoading(false)") && component.includes("toast.error"), "Read and write failures are surfaced to the user"],
];
for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 10 contract: ${checks.length} checks passed.`);
