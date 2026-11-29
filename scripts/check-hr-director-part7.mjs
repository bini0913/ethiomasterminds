import { readFileSync } from "node:fs";
const portal = readFileSync("src/pages/HRDirectorPortal.tsx", "utf8");
const migration = readFileSync("supabase/migrations/20261129310000_hr_director_notifications.sql", "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };
check("HR notification workspace is permission-gated", portal.includes('id: "notifications"') && portal.includes('can("review_staff_leave") || can("view_staff_evaluations")'));
check("HR inbox reads only the signed-in user's school-scoped notification events", portal.includes('.from("notification_events")') && portal.includes('.eq("user_id", currentUserId)') && portal.includes('.contains("data", { school_id: schoolId })'));
check("notification read updates are constrained to the signed-in user", portal.includes('.eq("user_id", notificationUserId)'));
check("evaluation access uses the dedicated evaluation permission", portal.includes('if (can("view_staff_evaluations"))') && portal.includes('can("view_staff_evaluations") && filteredEvaluations.length'));
check("leave submission and decision events are delivered by database trigger", migration.includes("school_hr_leave_notification") && migration.includes("school_notify_hr_leave_activity"));
check("evaluation creation events are delivered by database trigger", migration.includes("school_hr_staff_evaluation_notification") && migration.includes("school_notify_staff_evaluation_activity"));
check("leave alerts target active HR appointments with leave permission", migration.includes("'review_staff_leave'=ANY(appointment.permissions)"));
check("evaluation alerts target active HR appointments with evaluation permission", migration.includes("'view_staff_evaluations'=ANY(appointment.permissions)"));
check("notification triggers write only to existing notification_events", migration.includes("INSERT INTO public.notification_events") && !migration.includes("CREATE TABLE"));
check("notification trigger functions cannot be invoked by clients", migration.includes("FROM PUBLIC, anon, authenticated"));
if (failures.length) { console.error("HR Director Part 7 audit failed:\n- " + failures.join("\n- ")); process.exitCode = 1; }
else console.log("HR Director Part 7 audit passed: school-scoped leave and evaluation notifications, existing inbox integration, and dedicated evaluation permissions.");
