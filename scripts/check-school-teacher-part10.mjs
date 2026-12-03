import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261203110000_school_teacher_tasks_progress_evaluations_part10.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_tasks_progress_evaluations_part10.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Teacher task updates use the guarded server RPC", portal.includes('rpc("school_teacher_update_assigned_task"') && !portal.includes('from("school_staff_tasks").update(')],
  ["Task submissions require a meaningful response and are length-bounded in the UI", portal.includes('response.trim().length < 3') && portal.includes("maxLength={4000}")],
  ["Task update controls prevent duplicate submissions", portal.includes("taskSubmittingId") && portal.includes("Saving…") && portal.includes("Submitting…")],
  ["Task dashboard shows open, awaiting-review, verified and overdue counts", portal.includes('label="Open tasks"') && portal.includes('label="Awaiting review"') && portal.includes('label="Verified"') && portal.includes('label="Overdue"')],
  ["Teacher task view displays immutable assignment details and task history", portal.includes("Task history") && portal.includes("school_staff_task_events") && portal.includes("Task details are assigned by school leadership")],
  ["Task event history is loaded only for the teacher's assigned task IDs", portal.includes('.in("task_id", loadedTaskIds)')],
  ["Progress includes approved assessment averages and graded homework averages", portal.includes("gradedHomeworkCount") && portal.includes("homeworkAverage") && portal.includes("assessment average")],
  ["Progress view explicitly avoids presenting teacher-scoped data as official results", portal.includes("not official report-card averages or school-wide rankings")],
  ["Performance evaluations remain read-only and scoped to the signed-in teacher membership", portal.includes('.eq("target_membership_id", activeMembership.id)') && portal.includes("Read-only feedback published to your own School Teacher membership")],
  ["Task history table has RLS and a task-visibility policy", migration.includes("ALTER TABLE public.school_staff_task_events ENABLE ROW LEVEL SECURITY") && migration.includes("school_can_view_staff_task(task_id)")],
  ["Task history writes are trigger-only", migration.includes("REVOKE ALL ON TABLE public.school_staff_task_events FROM PUBLIC, anon, authenticated") && migration.includes("GRANT SELECT ON TABLE public.school_staff_task_events TO authenticated")],
  ["Task history trigger records creation and lifecycle events", migration.includes("AFTER INSERT OR UPDATE OF status, response") && migration.includes("'created'") && migration.includes("'verified'") && migration.includes("'returned'")],
  ["Task update RPC requires an active caller-owned School Teacher membership", migration.includes("teacher.user_id = auth.uid()") && migration.includes("teacher.school_role = 'teacher'") && migration.includes("teacher.status = 'active'")],
  ["Task update RPC enforces task ownership, transitions and response limits", migration.includes("v_task.assigned_to_membership_id <> v_actor") && migration.includes("p_status NOT IN ('in_progress', 'submitted')") && migration.includes("char_length(v_response) > 4000") && migration.includes("char_length(v_response) < 3")],
  ["Task update RPC is unavailable to public and anonymous roles", migration.includes("REVOKE ALL ON FUNCTION public.school_teacher_update_assigned_task(uuid,text,text) FROM PUBLIC, anon") && migration.includes("GRANT EXECUTE ON FUNCTION public.school_teacher_update_assigned_task(uuid,text,text) TO authenticated")],
  ["PgTAP covers task ownership, history privacy, RPC privileges and immutable evaluations", test.includes("plan(19)") && test.includes("assigned to their own membership") && test.includes("cannot forge task history") && test.includes("evaluations remain immutable")],
  ["Part 10 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part10"] === "node scripts/check-school-teacher-part10.mjs"],
  ["Part 10 checker runs in signed-in portal reliability CI", workflow.includes("check:school-teacher-part10")],
  ["Part 10 scope and security boundaries are documented", docs.includes("Part 10 — tasks, student progress and evaluations") && docs.includes("school_teacher_update_assigned_task")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 10 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 10 tasks, progress and evaluations contract passed.");
