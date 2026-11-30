import fs from "node:fs";
const portal=fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx","utf8");
const workspace=fs.readFileSync("src/components/school/ViceDirectorWorkspaces.tsx","utf8");
const migration=fs.readFileSync("supabase/migrations/20261130100000_school_division_escalations.sql","utf8");
const docs=fs.readFileSync("docs/portals/vice-director-workflows.md","utf8");
const checks=[
 ["Part 6 escalation workspace integrated into scoped leadership portal",portal.includes("ViceDirectorEscalations")&&portal.includes('case "escalations"')],
 ["escalation create uses protected RPC",workspace.includes('school_division_escalation_create')&&workspace.includes('school_division_escalation_list')],
 ["Director review actions exposed",workspace.includes('school_division_escalation_review')&&workspace.includes('acknowledged')&&workspace.includes('returned')&&workspace.includes('resolved')],
 ["review role limited to division director appointment",portal.includes("canReview={isDivisionDirector}")],
 ["Part 7 student oversight page scoped to VD permissions",portal.includes('case "student_oversight"')&&portal.includes('isViceDirector && can("view_students")')],
 ["student overview only consumes permitted records and does not mutate",workspace.includes("Read-only division-level student monitoring")&&!workspace.includes("school_student_marks")&&!workspace.includes("school_memberships")],
 ["student attendance/support scope filtered to visible student memberships",workspace.includes("studentIds.has(r.student_membership_id)")],
 ["escalation RPC security still active",migration.includes("REVOKE ALL ON public.school_division_escalations FROM PUBLIC,anon,authenticated")&&migration.includes("school_division_escalation_actor_scope")],
 ["docs Parts 6 and 7",docs.includes("Part 6 — escalation workspace")&&docs.includes("Part 7 — student oversight")],
 ["notifications limitation transparently documented",(docs.includes("Notifications are not yet connected")||docs.includes("Notification delivery is not connected"))],
];
for(const [name,ok] of checks){console.log((ok?"PASS ":"FAIL ")+name);if(!ok)process.exitCode=1;}
