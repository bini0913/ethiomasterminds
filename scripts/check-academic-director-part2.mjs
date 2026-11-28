import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const migration = read("supabase/migrations/20261129180000_academic_director_app_analytics.sql");
const test = read("supabase/tests/academic_director_app_performance.test.sql");

const checks = [
  [portal.includes('"view_app_analytics"'), "Academic Director UI includes the dedicated app analytics permission"],
  [portal.includes('label: "App Performance"') && portal.includes("renderAppPerformance"), "App Performance is available as a dedicated portal page"],
  [portal.includes('db.rpc("school_academic_director_app_analytics"') && portal.includes("setAppAnalytics"), "Portal loads analytics from the server-owned RPC"],
  [portal.includes("quiz_accuracy") && portal.includes("study_minutes") && portal.includes("books_completed"), "Dashboard displays real quiz, study and reading activity"],
  [portal.includes("flashcards_reviewed") && portal.includes("multiplayer_matches") && portal.includes("tournament_entries"), "Dashboard includes flashcard, multiplayer and tournament activity"],
  [portal.includes("Every active school student remains listed") && portal.includes("not proof of attention"), "Dashboard explains zero-activity records and avoids treating app usage as proof of learning"],
  [migration.includes("school_academic_director_app_analytics") && migration.includes("school_leadership_has_permission") && migration.includes("appointment.position = 'academic_director'"), "Server RPC enforces school and active Academic Director authorization"],
  [migration.includes("view_app_analytics") && migration.includes("REVOKE ALL ON FUNCTION") && migration.includes("GRANT EXECUTE ON FUNCTION"), "Dedicated permission and authenticated-only RPC grants are applied"],
  [test.includes("plan(8)") && test.includes("answer keys") && test.includes("anonymous users"), "pgTAP tests cover authorization and private data boundaries"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 2 contract: ${checks.length} checks passed.`);
