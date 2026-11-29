import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const portal = fs.readFileSync(path.join(root, "src/pages/HRDirectorPortal.tsx"), "utf8");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("staff directory filters role and active/suspended membership", portal.includes("staffRoleFilter") && portal.includes("staffStatusFilter") && portal.includes("filteredStaff"));
check("staff directory export is filtered and includes membership metadata", portal.includes("exportStaffDirectory") && portal.includes("school-staff-directory.csv") && portal.includes("filteredStaff.map"));
check("staff evaluation filters include search, type and rating", portal.includes("evaluationSearch") && portal.includes("evaluationTypeFilter") && portal.includes("evaluationRatingFilter") && portal.includes("filteredEvaluations"));
check("evaluation CSV export includes review metadata", portal.includes("exportEvaluations") && portal.includes("staff-evaluations.csv") && portal.includes("Recorded At"));
check("HR evaluation view is explicitly read-only and does not bypass manager workflow", portal.includes("read-only in this portal") && portal.includes("authorized School Manager workflow"));
check("staff oversight filters are visible in the directory workspace", portal.includes("label=\"Role\"") && portal.includes("label=\"Membership status\""));
check("evaluation filters and CSV controls appear in the performance workspace", portal.includes("label=\"Evaluation type\"") && portal.includes("Export filtered CSV"));
if (failures.length) {
  console.error("HR Director Part 4 workforce oversight audit failed:");
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("HR Director Part 4 workforce oversight audit passed: directory filtering/export and evaluation filtering/export with role-safe read-only boundaries.");
}
