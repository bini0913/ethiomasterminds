import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261202200000_school_teacher_behavior_part7.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_behavior_part7.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Behavior follow-ups load through the RLS-protected school table", portal.includes('db.from("school_behavior_followups")') && portal.includes("setBehaviorFollowups(behaviorFollowupsRes.data ?? [])")],
  ["Teacher creates follow-ups through the guarded RPC", portal.includes('rpc("school_teacher_create_behavior_followup"')],
  ["Follow-up status and outcome changes use the guarded RPC", portal.includes('rpc("school_teacher_update_behavior_followup"')],
  ["Follow-ups can only be created from approved reports in homeroom scope", portal.includes('report.status === "approved" && homeroomSectionIds.includes(report.section_id)')],
  ["Follow-up completion requires an outcome", portal.includes('status === "completed" && outcome.length < 3')],
  ["Behavior rejection requires a meaningful reason in the UI", portal.includes('!approve && reviewNote.length < 3')],
  ["Follow-up table has RLS enabled", migration.includes("ALTER TABLE public.school_behavior_followups ENABLE ROW LEVEL SECURITY")],
  ["Follow-up history has RLS enabled", migration.includes("ALTER TABLE public.school_behavior_followup_history ENABLE ROW LEVEL SECURITY")],
  ["Review history has RLS enabled", migration.includes("ALTER TABLE public.school_behavior_report_review_history ENABLE ROW LEVEL SECURITY")],
  ["Direct follow-up writes are revoked from clients", migration.includes("REVOKE ALL ON public.school_behavior_followups FROM PUBLIC, anon, authenticated") && migration.includes("GRANT SELECT ON public.school_behavior_followups TO authenticated")],
  ["Follow-up creation verifies approved report and homeroom scope", migration.includes("school_can_manage_behavior_followup(p_report_id)") && migration.includes("v_report.status <> 'approved'")],
  ["Follow-up update is limited to assigned teacher or leadership", migration.includes("v_actor_membership = v_followup.assigned_to_membership_id") && migration.includes("Only the assigned homeroom teacher or school leadership")],
  ["Follow-up completion requires outcome and terminal states lock", migration.includes("A meaningful outcome is required to complete a follow-up") && migration.includes("Completed or cancelled follow-ups are locked")],
  ["Behavior report review requires a rejection reason", migration.includes("A reason of at least 3 characters is required when rejecting")],
  ["Behavior review and follow-up audit triggers are installed", migration.includes("school_behavior_report_review_audit") && migration.includes("school_behavior_followup_audit")],
  ["PgTAP covers RLS, grants, guarded RPCs and audit", test.includes("plan(15)") && test.includes("authenticated users can only read follow-ups") && test.includes("behavior review and follow-up changes are audited transactionally")],
  ["Part 7 contract is registered in package scripts", packageJson.scripts["check:school-teacher-part7"] === "node scripts/check-school-teacher-part7.mjs"],
  ["Part 7 contract is included in portal reliability CI", workflow.includes("check:school-teacher-part7")],
  ["Teacher roadmap documents Part 7 behavior support", docs.includes("Part 7 — behavior") && docs.includes("student-support follow-ups")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 7 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 7 behavior and support contract passed.");
