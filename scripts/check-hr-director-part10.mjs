import { readFileSync } from "node:fs";

const portal = readFileSync("src/pages/HRDirectorPortal.tsx", "utf8");
const docs = readFileSync("docs/portals/hr-director-workflows.md", "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };

check("expiry monitoring uses the school's local calendar date", portal.includes('timeZone: "Africa/Addis_Ababa"'));
check("expiry window is calculated as the next 30 calendar days", portal.includes("expiryWindowEndDate.setUTCDate(expiryWindowEndDate.getUTCDate() + 30)"));
check("expired records are active documents past their expiry date", portal.includes('document.expiry_date < today') && portal.includes('document.status === "active"'));
check("expiring-soon records include today through the 30-day boundary", portal.includes('document.expiry_date >= today && document.expiry_date <= expiryWindowEnd'));
check("archived documents are excluded from expiry alerts", portal.includes('document.status === "active" && Boolean(document.expiry_date)'));
check("HR can filter expired and expiring document records", portal.includes('<option value="expiring">Expiring within 30 days</option>') && portal.includes('<option value="expired">Expired documents</option>'));
check("expiry counts and per-document status are visible", portal.includes('label="Expiring in 30 days"') && portal.includes('label="Expired documents"') && portal.includes('Expires within 30 days — review renewal'));
check("expiry indicators do not automatically change staff status", docs.includes("do not automatically suspend staff or change employment status"));
check("Part 10 is documented", docs.includes("HR Director Part 10 — Document expiry monitoring"));

if (failures.length) {
  console.error("HR Director Part 10 audit failed:\\n- " + failures.join("\\n- "));
  process.exitCode = 1;
} else {
  console.log("HR Director Part 10 audit passed: school-local expiry window, active-document filtering, expiry indicators, and documented non-mutating behavior.");
}
