import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx", "utf8");
const docs = fs.readFileSync("docs/portals/vice-director-workflows.md", "utf8");
const checks = [
  ["Vice Director review queue is part of the dedicated coordination workspace", /const renderViceDirectorCoordination = \(\) =>[\s\S]*?Division review queue/],
  ["Attendance follow-up uses current-day sessions and existing attendance permission", /can\("view_attendance"\) \|\| can\("review_attendance"\)[\s\S]*?todaySessions\.filter/],
  ["Assessment follow-up uses real submitted assessment records", /pendingAssessments\.length[\s\S]*?Open academic oversight/],
  ["Student-support count is gated by discipline permissions", /can\("view_discipline"\) \|\| can\("review_discipline"\)[\s\S]*?behaviorReports\.length/],
  ["Task follow-up is gated by existing task permissions", /can\("manage_team_tasks"\) \|\| can\("assign_team_tasks"\)[\s\S]*?openTasks\.length/],
  ["Review queue explicitly remains read-only and escalates to Division Director", /read-only coordination summary[\s\S]*?escalates unresolved matters to the Division Director/],
  ["Official result publication remains Division Director-only", /case "results": content = isDivisionDirector && can\("review_results"\)/],
];
const failures = checks.filter(([name, pattern]) => {
  if (!pattern.test(name.includes("read-only") ? docs : portal)) {
    console.error("FAIL: " + name);
    return true;
  }
  console.log("PASS: " + name);
  return false;
});
if (failures.length) process.exit(1);
console.log("Vice Director Part 3 contract checks passed (" + checks.length + ").");
