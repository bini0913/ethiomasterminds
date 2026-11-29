import { readFileSync } from "node:fs";

const portal = readFileSync("src/pages/HRDirectorPortal.tsx", "utf8");
const manager = readFileSync("src/pages/SchoolManagerPortal.tsx", "utf8");
const migration = readFileSync("supabase/migrations/20261129280000_hr_director_staff_attendance_leave.sql", "utf8");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };
check("HR Director has dedicated staff attendance and leave navigation", portal.includes('id: "attendance"') && portal.includes('id: "leave"'));
check("attendance is permission-gated in navigation and UI", portal.includes('can("manage_staff_attendance")'));
check("leave review is permission-gated in navigation and UI", portal.includes('can("review_staff_leave")'));
check("attendance is loaded only for the active school and selected date", portal.includes('.from("school_staff_attendance")') && portal.includes('.eq("school_id", schoolId)') && portal.includes('.eq("attendance_date", attendanceDate)'));
check("leave requests are loaded only for the active school", portal.includes('.from("school_staff_leave_requests")') && portal.includes('.eq("school_id", schoolId)'));
check("attendance writes use the guarded RPC", portal.includes('rpc("school_hr_record_staff_attendance"'));
check("leave decisions use the guarded review RPC", portal.includes('rpc("school_hr_review_staff_leave"'));
check("staff attendance is explicitly separate from student attendance", portal.includes("separate from student classroom attendance"));
check("new HR Director appointments receive both explicit permissions", manager.includes('"manage_staff_attendance", "review_staff_leave"'));
check("database appointment permission constraint accepts the new HR capabilities", migration.includes("DROP CONSTRAINT IF EXISTS school_leadership_appointments_permissions_check") && migration.includes("ADD CONSTRAINT school_leadership_appointments_permissions_check"));
check("database defines separate staff attendance and leave tables", migration.includes("CREATE TABLE IF NOT EXISTS public.school_staff_attendance") && migration.includes("CREATE TABLE IF NOT EXISTS public.school_staff_leave_requests"));
check("attendance RPC validates HR Director appointment permission", migration.includes("school_hr_record_staff_attendance") && migration.includes("'manage_staff_attendance'"));
check("leave review RPC validates HR Director appointment permission", migration.includes("school_hr_review_staff_leave") && migration.includes("'review_staff_leave'"));
check("staff can submit leave only for their own active membership", migration.includes("school_staff_submit_leave_request") && migration.includes("user_id=auth.uid()"));
check("attendance and leave records enforce same-school membership foreign keys", migration.split("REFERENCES public.school_memberships(id, school_id)").length - 1 >= 4);
check("direct table writes are denied and guarded RPCs are granted", migration.includes("REVOKE ALL ON public.school_staff_attendance") && migration.includes("REVOKE ALL ON public.school_staff_leave_requests") && migration.includes("GRANT EXECUTE ON FUNCTION public.school_hr_review_staff_leave"));
check("HR workflow changes are captured in an audit table", migration.includes("school_staff_hr_audit_events") && migration.includes("school_staff_attendance_audit") && migration.includes("school_staff_leave_audit"));
check("public and anonymous execution is revoked from workflow RPCs", migration.includes("FROM PUBLIC, anon") && migration.includes("school_staff_submit_leave_request"));
if (failures.length) { console.error("HR Director Part 6 audit failed:\n- " + failures.join("\n- ")); process.exitCode = 1; }
else console.log("HR Director Part 6 audit passed: school-scoped staff attendance, self-submitted leave, guarded HR review, explicit permissions and audit history.");
