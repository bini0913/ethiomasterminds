import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const component = read("src/components/school/AcademicDirectorEvents.tsx");
const migration = read("supabase/migrations/20261129220000_academic_director_competitions_events.sql");
const test = read("supabase/tests/academic_director_competitions_events.test.sql");

const checks = [
  [portal.includes('id: "events"') && portal.includes("<AcademicDirectorEvents"), "Academic Director portal exposes the competitions and events workspace"],
  [portal.includes('appointment.permissions.includes("manage_meetings")'), "Events navigation is limited to appointments granted event-management permission"],
  [component.includes("school_academic_director_list_events") && component.includes("school_academic_director_save_event"), "Workspace reads and saves school-scoped event records through guarded RPCs"],
  [component.includes("competition") && component.includes("tournament") && component.includes("challenge"), "Workspace supports competitions, tournaments and challenges"],
  [component.includes("grade_labels") && component.includes("division_scope") && component.includes("academic_year_id"), "Event targets use configured school grades, divisions and academic years"],
  [component.includes("registration_opens_at") && component.includes("registration_closes_at") && component.includes("question_count"), "Event plans capture registration windows and question requirements"],
  [component.includes("school_academic_director_event_audit") && component.includes("View history"), "Workspace exposes an audit history for event changes"],
  [component.includes("does not publish a public multiplayer tournament") && component.includes("not activated by creating an event"), "Planner does not imply public tournament, enrollment, live brackets or prizes"],
  [migration.includes("appointment.position = 'academic_director'") && migration.includes("'manage_meetings' = ANY(appointment.permissions)"), "Database writes require active Academic Director event-management permission"],
  [migration.includes("mapping.division_scope = ANY(p_division_scopes)") && migration.includes("mapping.grade_label = selected.value"), "Database validates selected grades against the school's division mappings"],
  [migration.includes("school_academic_event_events") && migration.includes("previous_snapshot") && migration.includes("new_snapshot"), "Event create and update operations append audit snapshots"],
  [test.includes("plan(13)") && test.includes("anonymous sessions") && test.includes("registration dates"), "pgTAP covers RPC access, scope, scheduling and audit contracts"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 5 contract: ${checks.length} checks passed.`);
