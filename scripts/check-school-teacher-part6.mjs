import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261202010000_school_teacher_attendance_part6.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_attendance_part6.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const handlerStart = portal.indexOf("const recordAttendance = async");
const handlerEnd = portal.indexOf("const createBehaviorReport = async", handlerStart);
const attendanceHandler = handlerStart >= 0 && handlerEnd > handlerStart ? portal.slice(handlerStart, handlerEnd) : "";
const checks = [
  ["Teacher attendance submits through one guarded RPC", attendanceHandler.includes('rpc("school_teacher_submit_attendance"') && !attendanceHandler.includes('school_attendance_records")') && !attendanceHandler.includes('school_attendance_sessions")')],
  ["Teacher attendance is restricted to assigned homeroom sections", attendanceHandler.includes("homeroomSectionIds.includes(section.id)") && portal.includes("const homeroomSectionIds")],
  ["Teacher UI sends the complete active section roster", attendanceHandler.includes("assignedStudents.filter((student) => student.section_id === section.id)") && attendanceHandler.includes("student_membership_id: student.id")],
  ["Teacher UI prevents future attendance dates", attendanceHandler.includes("attendanceDate > new Date().toLocaleDateString") && portal.includes('max={new Date().toLocaleDateString("en-CA")}')],
  ["Backend requires active teacher homeroom assignment", migration.includes("assignment.assignment_kind = 'homeroom'") && migration.includes("teacher.status = 'active'")],
  ["Backend requires a complete duplicate-free active roster", migration.includes("v_payload_count <> v_roster_count") && migration.includes("count(DISTINCT item.student_membership_id)")],
  ["Backend validates status, note length and future dates", migration.includes("Attendance date cannot be in the future") && migration.includes("item.attendance_status NOT IN") && migration.includes("length(coalesce(item.note,'')) > 500")],
  ["Backend serializes same-section same-date submissions", migration.includes("ON CONFLICT (school_id, section_id, attendance_date) DO NOTHING") && migration.includes("FOR UPDATE")],
  ["Backend locks submitted sessions and blocks duplicate submissions", migration.includes("v_session.status <> 'open'") && migration.includes("SET status = 'submitted'")],
  ["Linked parents receive notifications in the same transaction", migration.includes("school_parent_notifications") && migration.includes("Attendance recorded")],
  ["Leadership corrections require school manager/admin scope", migration.includes("school_manager_correct_attendance") && migration.includes("is_school_manager_or_admin")],
  ["Attendance corrections are audited with previous and new values", migration.includes("school_attendance_correction_history") && migration.includes("previous_status") && migration.includes("new_status") && migration.includes("reason text NOT NULL")],
  ["Correction history is private and leadership-readable", migration.includes("REVOKE ALL ON public.school_attendance_correction_history") && migration.includes("school_attendance_correction_history_leadership_read")],
  ["PgTAP covers privileges, scope, roster, locking and correction audit", test.includes("plan(16)") && test.includes("complete duplicate-free roster") && test.includes("correction RPC requires leadership")],
  ["Part 6 contract is registered in package scripts", packageJson.scripts["check:school-teacher-part6"] === "node scripts/check-school-teacher-part6.mjs"],
  ["Part 6 contract is included in portal reliability CI", workflow.includes("check:school-teacher-part6")],
  ["Teacher roadmap documents Part 6 attendance lifecycle", docs.includes("Part 6 — attendance") && docs.includes("atomic") && docs.includes("leadership correction")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 6 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 6 attendance contract passed.");
