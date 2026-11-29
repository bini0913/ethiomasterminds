import { readFileSync } from "node:fs";

const component = readFileSync("src/components/school/SchoolStaffLeaveWorkspace.tsx", "utf8");
const teacher = readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const finance = readFileSync("src/pages/SchoolFinancePortal.tsx", "utf8");
const leadership = readFileSync("src/pages/SchoolLeadershipPortal.tsx", "utf8");
const hr = readFileSync("src/pages/HRDirectorPortal.tsx", "utf8");
const migration = readFileSync("supabase/migrations/20261130000400_hr_staff_leave_self_service_safeguards.sql", "utf8");
const test = readFileSync("supabase/tests/hr_director_staff_attendance_leave.test.sql", "utf8");
const docs = readFileSync("docs/portals/hr-director-workflows.md", "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };

check("staff submit leave only through the guarded RPC", component.includes('rpc("school_staff_submit_leave_request"') && !component.includes('.insert(') && !component.includes('.update('));
check("staff history is constrained to the active school and own membership", component.includes('.eq("school_id", schoolId)') && component.includes('.eq("staff_membership_id", membershipId)'));
check("workspace displays leave status and HR review details", component.includes("request.status") && component.includes("request.reviewed_at") && component.includes("request.review_note"));
check("teacher portal exposes My Leave", teacher.includes('id: "my_leave"') && teacher.includes('<SchoolStaffLeaveWorkspace'));
check("finance portal exposes My Leave", finance.includes('id: "my_leave"') && finance.includes('<SchoolStaffLeaveWorkspace'));
check("leadership portal exposes My Leave only to staff memberships", leadership.includes('["admin", "teacher", "finance"].includes(membership.school_role)') && leadership.includes('case "my_leave"') && leadership.includes('<SchoolStaffLeaveWorkspace'));
check("HR Director can submit and track their own leave", hr.includes('title="My leave requests"') && hr.includes('<SchoolStaffLeaveWorkspace schoolId={schoolId} membershipId={appointment.membership_id}'));
check("HR UI does not offer self-review controls", hr.includes('request.staff_membership_id === appointment.membership_id') && hr.includes("must be reviewed by another authorized school leader"));
check("database blocks HR Directors from reviewing their own requests", migration.includes("v_actor.id = v_request.staff_membership_id") && migration.includes("HR Directors cannot review their own leave requests"));
check("database regression test covers separation of duties", test.includes("HR Directors cannot approve or reject their own leave requests"));
check("Part 11 behavior is documented", docs.includes("HR Director Part 11 — Staff leave self-service"));

if (failures.length) {
  console.error("HR Director Part 11 audit failed:\\n- " + failures.join("\\n- "));
  process.exitCode = 1;
} else {
  console.log("HR Director Part 11 audit passed: staff-only request history, guarded submission, portal integration, review visibility, and HR separation of duties.");
}
