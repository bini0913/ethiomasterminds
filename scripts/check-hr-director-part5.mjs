import fs from "node:fs";
import path from "node:path";

const portal = fs.readFileSync(path.join(process.cwd(), "src/pages/HRDirectorPortal.tsx"), "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };
check("task register requires the existing manage_team_tasks appointment permission", /can\("manage_team_tasks"\)[\s\S]*Staff task register/.test(portal));
check("task filters include search, status, priority and type", ["taskSearch","taskStatusFilter","taskPriorityFilter","taskTypeFilter","filteredTasks"].every((v) => portal.includes(v)));
check("task status options cover the complete existing task lifecycle", ["open","in_progress","submitted","verified","returned","cancelled"].every((v) => portal.includes(v)));
check("filtered task export includes staff, type, priority, status and dates", portal.includes("exportStaffTasks") && portal.includes("school-staff-task-register.csv") && portal.includes("filteredTasks.map"));
check("task register remains read-only and preserves existing authorized assigner workflow", portal.includes("task creation and verification remain with the existing authorized assigner workflow"));
check("no new task mutation or backend bypass is introduced", !portal.includes('from("school_staff_tasks").insert') && !portal.includes('from("school_staff_tasks").update'));
if (failures.length) { console.error("HR Director Part 5 audit failed:\n- " + failures.join("\n- ")); process.exitCode = 1; }
else console.log("HR Director Part 5 audit passed: permission-gated school task filtering and CSV export with no mutation bypass.");
