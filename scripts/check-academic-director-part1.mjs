import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const migration = read("supabase/migrations/20261129160000_academic_director_schoolwide_visibility.sql");
const leadershipPortal = read("src/pages/SchoolLeadershipPortal.tsx");

const checks = [
  [leadershipPortal.includes('appointment.position === "academic_director"'), "Academic Director keeps its existing dedicated portal entry"],
  [portal.includes('"view_students"') && portal.includes('"view_staff"') && portal.includes('"view_attendance"') && portal.includes('"review_results"'), "Academic Director receives the complete school-wide academic permission set in the portal"],
  [portal.includes('label: "All Students"') && portal.includes("renderStudents"), "School-wide active student directory is available"],
  [portal.includes('label: "Teachers"') && portal.includes("renderTeachers"), "School-wide teacher directory and assignment visibility are available"],
  [portal.includes('label: "Student Performance"') && portal.includes("renderPerformance"), "Published student performance and ranking view is available"],
  [portal.includes("school_term_results") && portal.includes("overall_average_score") && portal.includes("overall_rank_position"), "Performance view reads official published term averages and ranks"],
  [portal.includes("teacherAssignments") && portal.includes("subject_name") && portal.includes("xp,level,rank,badges") && portal.includes("App XP"), "Teacher directory uses existing subject and section assignments"],
  [migration.includes("school_force_academic_director_permissions") && migration.includes("BEFORE INSERT OR UPDATE"), "Database forces the Academic Director's school-wide academic permissions on new and updated appointments"],
  [migration.includes("UPDATE public.school_leadership_appointments") && migration.includes("position = 'academic_director'"), "Existing Academic Director appointments are upgraded consistently"],
  [migration.includes("appointment.position = 'academic_director'") && migration.includes("school_can_view_term_result"), "Academic Director can read term results through the existing guarded result gate"],
  [migration.includes("WHEN appointment.position = 'academic_director' THEN true"), "Academic Director visibility includes unassigned teachers and students in unmapped grades across the same school"],
  [migration.includes("WHEN appointment.position = 'hr_director' THEN leader.school_role = 'finance'"), "Existing HR Director finance-membership scope is preserved"],
  [migration.includes("school_term_result_events_leadership_read") && migration.includes("school_leadership_has_permission"), "Academic Director can read school-wide result audit events"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 1 contract: ${checks.length} checks passed.`);
