import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const academic = fs.readFileSync("supabase/migrations/20261115150000_school_academic_attendance_behavior.sql", "utf8");
const homework = fs.readFileSync("supabase/migrations/20261115159000_school_homework_workflows.sql", "utf8");
const homeworkPart5 = fs.readFileSync("supabase/migrations/20261201230000_school_teacher_homework_lifecycle.sql", "utf8");
const attendancePart6 = fs.readFileSync("supabase/migrations/20261202010000_school_teacher_attendance_part6.sql", "utf8");
const approval = fs.readFileSync("supabase/migrations/20261115154000_school_content_approval.sql", "utf8");
const atomicQuiz = fs.readFileSync("supabase/migrations/20261201220000_school_teacher_atomic_quiz_authoring.sql", "utf8");
const messaging = fs.readFileSync("supabase/migrations/20261115167000_teacher_parent_messaging_completion.sql", "utf8");
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");

const checks = [
  ["School Teacher portal is separate from Individual Teacher portal", portal.includes("export default function SchoolTeacherPortal") && !portal.includes('from "@/pages/TeacherPortal"')],
  ["assignment query is school and teacher-membership scoped", portal.includes('from("school_teacher_assignments")') && portal.includes('.eq("school_id", schoolId)') && portal.includes('.eq("teacher_membership_id", activeMembership.id)')],
  ["teacher section list derives from active returned assignments", portal.includes("const assignedSectionIds = useMemo") && portal.includes("assignments.map((assignment) => assignment.section_id)") && portal.includes("const assignedSections = sections.filter((section) => assignedSectionIds.includes(section.id))")],
  ["student register filters active students to assigned sections", portal.includes('members.filter((member) => member.status === "active" && assignedSectionIds.includes(member.section_id))')],
  ["subject teaching actions require subject assignment", portal.includes('assignment.assignment_kind === "subject"') && portal.includes("assignmentsForSection(assessmentSectionId)") && portal.includes("assignmentsForSection(homeworkSectionId)") && portal.includes("assignmentsForSection(quizSectionId)")],
  ["homeroom attendance requires homeroom assignment", portal.includes("homeroomSectionIds.includes(section.id)") && portal.includes("Only your assigned homeroom section can record daily attendance")],
  ["attendance session locks records but leaves section/date navigation available", portal.includes("disabled={attendanceReadOnly}") && !portal.includes('setAttendanceSectionId(event.target.value)} disabled={attendanceReadOnly}') && !portal.includes('setAttendanceDate(event.target.value)} disabled={attendanceReadOnly}')],
  ["attendance submits through the guarded atomic Part 6 RPC", portal.includes('rpc("school_teacher_submit_attendance"') && attendancePart6.includes("school_teacher_submit_attendance") && attendancePart6.includes("assignment.assignment_kind = 'homeroom'")],
  ["assessment marks submission uses guarded RPC", portal.includes('rpc("school_submit_assessment"') && academic.includes("school_submit_assessment(p_assessment_id uuid)")],
  ["quiz creation and review submission use guarded atomic RPC", portal.includes("school_teacher_create_and_submit_quiz") && atomicQuiz.includes("school_review_status = 'pending'") && atomicQuiz.includes("is_public = false")],
  ["homework creation and resubmission use atomic guarded RPCs", portal.includes("school_teacher_create_submit_homework") && portal.includes("school_teacher_update_submit_homework") && homeworkPart5.includes("school_teacher_create_submit_homework") && homework.includes("school_review_homework")],
  ["behavior review is explicitly homeroom scoped", portal.includes('rpc("school_review_behavior_report"') && academic.includes("school_review_behavior_report")],
  ["teacher messaging uses guarded conversation creation and parent-contact RPCs", portal.includes('rpc("school_create_conversation"') && portal.includes('rpc("school_teacher_parent_contacts"') && messaging.includes("school_teacher_parent_contacts")],
  ["core teacher load exposes retryable error state", portal.includes("setLoadError") && portal.includes("Try again") && portal.includes("void load()")],
  ["evaluations are optional and do not block the core teacher workspace", portal.includes("evaluationsRes.error") && portal.includes("Performance evaluations are temporarily unavailable")],
  ["teacher leave self-service is integrated", portal.includes("SchoolStaffLeaveWorkspace") && portal.includes('case "my_leave"')],
  ["teacher foundation audit documentation covers role and scope boundaries", docs.toLowerCase().includes("active assignments") && docs.includes("Individual Teacher Portal") && docs.includes("Part 1 — foundation")],
  ["teacher foundation contract is included in portal CI", workflow.includes("check:school-teacher-part1")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 1 contract audit failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else {
  console.log("\nSchool Teacher Part 1 contract audit passed.");
}
