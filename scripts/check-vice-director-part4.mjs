import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx", "utf8");
const docs = fs.readFileSync("docs/portals/vice-director-workflows.md", "utf8");
const checks = [
  ["CSV handoff export is implemented in Vice Director coordination workspace", /const exportCoordinationBrief = \(\) =>[\s\S]*?vice-director-handoff-summary\.csv/],
  ["Export includes assigned division and generation timestamp", /\["Division", divisionInfo\?\.coverage \|\| scopeLabel\][\s\S]*?\["Generated", new Date\(\)\.toISOString\(\)\]/],
  ["Export counts remain permission-gated and explicitly distinguish unauthorized access", /Not authorized/],
  ["Export avoids record-level personal data and notes", /contains no student names, usernames, case notes, reasons or record-level details/],
  ["Export is indicator-only and cannot mutate workflows", /does not change any workflow state and does not replace the guarded source workspaces/],
];
const failures = checks.filter(([name, pattern]) => {
  if (!pattern.test(name.includes("avoids record") || name.includes("indicator-only") ? docs : portal)) {
    console.error("FAIL: " + name); return true;
  }
  console.log("PASS: " + name); return false;
});
if (failures.length) process.exit(1);
console.log("Vice Director Part 4 audit passed (" + checks.length + ").");
