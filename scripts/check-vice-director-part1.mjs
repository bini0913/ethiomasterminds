import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx", "utf8");
const checks = [
  ["Vice Director is resolved as a distinct leadership position", /const isViceDirector = appointment\.position === "vice_director"/],
  ["Vice Director has a dedicated Division Coordination navigation item", /isViceDirector && can\("view_staff"\).*id: "coordination", label: "Division Coordination"/],
  ["The dedicated coordination page is rendered only for Vice Directors with staff visibility", /case "coordination": content = isViceDirector && can\("view_staff"\) \? renderViceDirectorCoordination\(\)/],
  ["The workspace reports division-scoped student and staff indicators", /label="Active students"/],
  ["The workspace shows live teacher assignment coverage", /teacherAssignments\.filter\(\(item\) => item\.teacher_membership_id === member\.id\)/],
  ["The workspace routes follow-up into existing permission-gated workflows", /Operational follow-up/],
  ["The workspace documents the School Manager and Division Director authority boundaries", /Authority boundaries/],
  ["Class section administration remains restricted to Division Directors", /case "sections": content = isDivisionDirector \? renderClassSections\(\)/],
  ["Official result publication remains restricted to Division Directors", /case "results": content = isDivisionDirector && can\("review_results"\)/],
  ["Team and teacher provisioning page remains restricted to Division Directors", /case "people": content = isDivisionDirector && can\("view_staff"\) \? renderDivisionPeople\(\)/],
];

const failures = checks.filter(([name, pattern]) => {
  if (!pattern.test(portal)) {
    console.error(`FAIL: ${name}`);
    return true;
  }
  console.log(`PASS: ${name}`);
  return false;
});

if (failures.length) process.exit(1);
console.log(`Vice Director Part 1 contract checks passed (${checks.length}).`);
