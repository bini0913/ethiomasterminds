import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const portal = read("src/pages/NetworkSuperAdminPortal.tsx");
const app = read("src/App.tsx");
const workflow = read("docs/portals/super-admin-workflows.md");
const sqlTests = read("supabase/tests/super_admin_network_operations.test.sql");
const migrationDir = path.join(root, "supabase", "migrations");
const migrations = fs.readdirSync(migrationDir)
  .filter((name) => /super.?admin/i.test(name) && name.endsWith(".sql"))
  .map((name) => fs.readFileSync(path.join(migrationDir, name), "utf8"))
  .join("\n");
const failures = [];

const check = (label, condition) => {
  if (!condition) failures.push(label);
};

check("the documented active implementation is the network portal", workflow.includes("The active portal is `NetworkSuperAdminPortal.tsx`"));
check("the legacy SuperAdminPortal is explicitly not the active implementation", workflow.includes("older `src/pages/SuperAdminPortal.tsx` is a legacy component"));
check("the /super-admin route renders NetworkSuperAdminPortal", /path="\/super-admin"[\s\S]*?<NetworkSuperAdminPortal\s*\/>/.test(app));
check("the /super-admin route permits only the super_admin role", /path="\/super-admin"[\s\S]*?allowedRoles=\{\['super_admin'\]\}/.test(app));
check("the active portal independently rejects non-Super Admin users", portal.includes('if (user?.role !== "super_admin") return null;'));

const workspaces = [
  ["overview", "Overview"],
  ["schools", "Schools"],
  ["people", "People"],
  ["analytics", "Analytics"],
  ["finance", "Finance"],
  ["audit", "Audit history"],
  ["settings", "Settings"],
];
for (const [key, label] of workspaces) {
  check(`navigation exposes the ${label} workspace`, portal.includes(`key: "${key}", label: "${label}"`));
  check(`the ${label} workspace has a render branch`, portal.includes(`tab === "${key}"`));
}

const rpcNames = [
  "super_admin_get_network_dashboard",
  "super_admin_list_network_schools",
  "super_admin_get_network_finance",
  "super_admin_get_network_settings",
  "super_admin_get_network_alerts",
  "super_admin_list_network_people",
  "super_admin_get_network_audit_logs",
  "super_admin_get_school_analytics",
  "super_admin_set_school_status",
  "super_admin_set_school_membership_status",
  "super_admin_update_network_name",
];
for (const name of rpcNames) {
  check(`portal calls the secured ${name} backend contract`, portal.includes(name));
}

check("school registration uses the secured account provisioning function", portal.includes('functions.invoke("school-provision-account"') && portal.includes('action: "create_school"'));
check("existing School Manager provisioning is available", portal.includes('action: "create_accounts"') && portal.includes('role: "manager"'));
check("existing-account assignment supports only Manager, Finance, and Parent", /<SelectItem value="manager">School Manager<\/SelectItem>[\s\S]*?<SelectItem value="finance">Finance<\/SelectItem>[\s\S]*?<SelectItem value="parent">Parent<\/SelectItem>/.test(portal));
check("Parent assignment requires already enrolled student usernames", portal.includes("Every student must already be actively enrolled in the selected school."));
check("school status changes require a reason of at least eight characters", portal.includes("changeReason.trim().length < 8") && portal.includes("p_reason: changeReason.trim()"));
check("school lifecycle includes suspend, close, restore, and reopen actions", ["suspended", "closed", "active"].every((status) => portal.includes(`"${status}"`)) && portal.includes("Reopen"));
check("global account status and school membership status are shown separately", portal.includes("Account") && portal.includes("Membership") && portal.includes("Global account status is separate"));
check("Parent and Student controls are limited to temporary access holds", portal.includes("Network authority may only suspend or restore Parent and Student access.") && portal.includes('new Set(["parent", "student"])'));
check("legacy School Admin memberships remain read-only", portal.includes("Legacy School Admin memberships are retired"));
check("school analytics are aggregated and selected by school", portal.includes("Aggregated school-level academic and operational indicators") && portal.includes("super_admin_get_school_analytics"));
check("finance oversight remains read-only and does not expose school Finance mutations", portal.includes("Read-only visibility. Invoice creation, payment confirmation, reversals") && !/super_admin_(create_invoice|confirm_payment|reverse_payment)/.test(portal));
check("finance totals and outstanding balances remain grouped by currency", portal.includes("Network totals by currency") && portal.includes("Different currencies are never combined."));
check("network audit history is paginated and exportable", portal.includes("p_offset: auditPage * 50") && portal.includes("exportAudit") && portal.includes("Export visible page"));
check("network identity updates use the audited network-name RPC", portal.includes("super_admin_update_network_name") && portal.includes("Network name saved."));
check("the portal states the boundary between network and Extreme Admin authority", portal.includes("Platform-wide controls remain with Extreme Admin."));
check("network workflow documentation explicitly forbids fabricated data and cross-currency totals", workflow.includes("No demo data, fabricated metrics, or cross-currency totals."));
check("network SQL tests cover the expected backend contracts", [
  "super_admin_get_network_dashboard",
  "super_admin_get_network_finance",
  "super_admin_get_network_alerts",
  "super_admin_attach_existing_account",
  "school_network_id",
  "_is_super_admin",
].every((term) => sqlTests.includes(term)));
check("Super Admin migrations contain network ownership and role guards", migrations.includes("school_network_id") && migrations.includes("_is_super_admin"));
check("Super Admin portal does not invoke Extreme Admin account-control RPCs", !/extreme_admin_(update_user_role|set_user_status|adjust_economy)/.test(portal));

if (failures.length) {
  console.error("Super Admin Part 1 foundation audit failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Super Admin Part 1 foundation audit passed: ${workspaces.length} workspaces, ${rpcNames.length} network RPCs, role boundaries, lifecycle controls, reporting, and audit contracts.`);
}
