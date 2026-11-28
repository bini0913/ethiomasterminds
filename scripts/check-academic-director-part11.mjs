import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/AcademicDirectorPortal.tsx");
const leadership = read("src/pages/SchoolLeadershipPortal.tsx");
const shell = read("src/components/school/SchoolPortalShell.tsx");
const rankings = read("src/components/school/AcademicDirectorSchoolRankings.tsx");
const pkg = JSON.parse(read("package.json"));
const workflow = read(".github/workflows/portal-reliability-tests.yml");

const sections = [
  ["overview", "Academic Director overview"],
  ["students", "School-wide student directory"],
  ["teachers", "Teacher directory"],
  ["teacher_performance", "Teacher performance"],
  ["performance", "Student academic performance"],
  ["app_performance", "Master Minds app performance"],
  ["divisions", "Division performance"],
  ["assessments", "Academic oversight"],
  ["curriculum", "Curriculum setup"],
  ["curriculum_coverage", "Curriculum delivery"],
  ["events", "Competitions and events"],
  ["question_bank", "Question bank"],
  ["challenge_readiness", "Challenge readiness"],
  ["rankings", "School rankings"],
  ["reports", "Academic reports"],
  ["interventions", "Student support plans"],
  ["leadership", "Division Directors"],
];

const checks = [
  [leadership.includes('appointment.position === "academic_director"'), "Dedicated Academic Director portal routing is preserved"],
  [portal.includes("useSchoolPortal") && portal.includes("activeSchool?.id"), "Portal data remains bound to the active school"],
  [portal.includes("useSchoolLeadership") && portal.includes("appointment.permissions"), "Portal derives capabilities from the active leadership appointment"],
  [sections.every(([id]) => portal.includes(`id: "${id}"`) && (portal.includes(`page === "${id}"`) || (id === "leadership" && portal.includes(": renderLeadership();")))), "All 17 Academic Director workspaces have navigation and render branches"],
  [portal.includes('can("view_students")') && portal.includes('can("view_staff")') && portal.includes('can("review_results")') && portal.includes('can("review_assessments")') && portal.includes('can("view_curriculum")') && portal.includes('can("view_app_analytics")') && portal.includes('can("view_attendance")'), "Sensitive workspaces and data requests are permission-gated"],
  [portal.includes('appointment.permissions.includes("manage_meetings")'), "Competition and challenge tools retain explicit meeting-management permission gate"],
  [portal.includes('db.from("school_memberships")') && portal.includes('.eq("school_id", schoolId)') && portal.includes('.eq("status", "active")'), "Student and staff membership reads are restricted to active memberships in the active school"],
  [portal.includes('db.rpc("school_academic_director_app_analytics"') && portal.includes('db.rpc("school_list_pending_content_reviews"'), "Dedicated guarded RPC data sources remain connected"],
  [portal.includes("Promise.all(Object.entries(requests)") && portal.includes("setError") && portal.includes("finally"), "Parallel loading, visible errors and loading cleanup are retained"],
  [portal.includes("AcademicDirectorTeacherPerformance") && portal.includes("AcademicDirectorCurriculumCoverage") && portal.includes("AcademicDirectorEvents") && portal.includes("AcademicDirectorQuestionBank") && portal.includes("AcademicDirectorChallengeReadiness") && portal.includes("AcademicDirectorSchoolRankings") && portal.includes("AcademicDirectorReports") && portal.includes("AcademicDirectorInterventions"), "All dedicated Academic Director feature modules are integrated"],
  [portal.includes("<SchoolPortalShell") && portal.includes("onNavigate") && shell.includes("navItems"), "Workspaces use the shared responsive school portal navigation shell"],
  [portal.includes("overflow-x-auto") && portal.includes("grid gap-3 sm:grid-cols-2"), "Wide data tables and dashboard grids include responsive layout patterns"],
  [portal.includes("No grade-to-division mappings are configured yet") && portal.includes("Unmapped"), "Unmapped grades are not silently assigned to a division"],
  [portal.includes("not proof of attention") && portal.includes("not a substitute for published school results"), "App engagement metrics are distinguished from academic achievement"],
  [rankings.includes("official ranking context") && rankings.includes("cross-grade leaderboard") && rankings.includes("grade and section"), "Official ranking scope is preserved and unlike grades are not combined into a leaderboard"],
  [portal.includes("reviewAssessment") && portal.includes("school_review_assessment") && portal.includes("school_review_homework"), "Existing guarded assessment and homework review workflows remain wired"],
  [pkg.scripts["check:academic-director-part10"] && pkg.scripts["check:academic-director-part11"], "Part 10 and final audit contracts are registered as package scripts"],
  [workflow.includes("npm run check:academic-director-part10") && workflow.includes("npm run check:academic-director-part11"), "Part 10 and final audit contracts run in signed-in portal CI"],
  [workflow.includes("mobile-chromium") && workflow.includes("desktop-chromium"), "Existing signed-in portal browser coverage runs on desktop and mobile"],
];
for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Academic Director Part 11 integration audit: ${checks.length} checks passed.`);
