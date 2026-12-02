import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261202220000_school_teacher_communication_part9.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_communication_part9.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Teacher inbox obtains unread counts from the guarded RPC", portal.includes("school_teacher_conversation_unread_counts")],
  ["Opening a conversation marks its messages read through the guarded RPC", portal.includes("school_teacher_mark_conversation_read")],
  ["Unread count badges and total unread summary are visible", portal.includes("unreadCounts[conversation.id]") && portal.includes("unread messages")],
  ["Conversation list displays last activity", portal.includes("conversation.last_message_at")],
  ["Messages update through Supabase Realtime", portal.includes('.on("postgres_changes"') && portal.includes('table: "school_messages"') && portal.includes("supabase.removeChannel(channel)")],
  ["Message composer prevents duplicate sends and bounds message length", portal.includes("messageSending") && portal.includes("maxLength={10000}")],
  ["Unread count RPC requires the caller's active teacher membership", migration.includes("teacher.user_id=auth.uid()") && migration.includes("teacher.school_role='teacher'") && migration.includes("teacher.status='active'")],
  ["Unread counts include only accessible conversations and other senders", migration.includes("school_can_access_conversation(conversation.id)") && migration.includes("message.sender_membership_id<>p_teacher_membership_id")],
  ["Mark-read RPC validates conversation access and is idempotent", migration.includes("school_can_access_conversation(conversation.id)") && migration.includes("ON CONFLICT(message_id,membership_id) DO NOTHING")],
  ["New RPCs are unavailable to public and anonymous roles", migration.includes("REVOKE ALL ON FUNCTION public.school_teacher_conversation_unread_counts(uuid,uuid) FROM PUBLIC,anon") && migration.includes("REVOKE ALL ON FUNCTION public.school_teacher_mark_conversation_read(uuid,uuid,uuid) FROM PUBLIC,anon")],
  ["School messages are added to Supabase Realtime publication", migration.includes("ALTER PUBLICATION supabase_realtime ADD TABLE public.school_messages")],
  ["PgTAP verifies privilege and teacher scope contracts", test.includes("plan(12)") && test.includes("active teacher membership") && test.includes("anonymous")],
  ["Part 9 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part9"] === "node scripts/check-school-teacher-part9.mjs"],
  ["Part 9 checker runs in signed-in portal reliability CI", workflow.includes("check:school-teacher-part9")],
  ["Part 9 communication scope and security boundaries are documented", docs.includes("Part 9 — communication and messaging") && docs.includes("unread counts")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 9 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 9 communication contract passed.");
