import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const component = read("src/components/school/AcademicDirectorCurriculumCoverage.tsx");
const migration = read("supabase/migrations/20261129210000_academic_director_curriculum_coverage.sql");
const test = read("supabase/tests/academic_director_curriculum_coverage.test.sql");

const checks = [
  [portal.includes('id: "curriculum_coverage"') && portal.includes("<AcademicDirectorCurriculumCoverage"), "Academic Director portal exposes curriculum delivery coverage"],
  [component.includes("school_academic_director_curriculum_coverage") && component.includes("p_school_id"), "Dashboard loads school-scoped curriculum coverage from the RPC"],
  [component.includes("needs_support") && component.includes("not_recorded") && component.includes("expected_end"), "Dashboard identifies support needs, missing progress and overdue units"],
  [component.includes("division_scope") && component.includes("academic_year_id") && component.includes("section_name"), "Dashboard supports division, year and section-level coverage"],
  [component.includes("not independently verified classroom observation or student mastery"), "Dashboard distinguishes teacher-reported delivery from verified teaching or student mastery"],
  [migration.includes("position = 'academic_director'") && migration.includes("'view_curriculum' = ANY(appointment.permissions)"), "RPC requires an active Academic Director appointment with curriculum permission"],
  [migration.includes("LEFT JOIN public.school_curriculum_progress") && migration.includes("unit.is_active"), "RPC preserves units without recorded progress and excludes archived units"],
  [migration.includes("school_leadership_has_permission") && migration.includes("mapping.grade_label = unit.grade_label"), "RPC enforces mapped grade and leadership permission scope"],
  [test.includes("plan(10)") && test.includes("anonymous sessions") && test.includes("units without progress"), "pgTAP covers authorization, read-only behavior and unrecorded units"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 4 contract: ${checks.length} checks passed.`);
