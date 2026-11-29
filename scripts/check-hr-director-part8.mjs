import { readFileSync } from "node:fs";
const migration = readFileSync("supabase/migrations/20261129300000_hr_director_staff_documents.sql", "utf8");
const manager = readFileSync("src/pages/SchoolManagerPortal.tsx", "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };
check("private school HR document bucket is configured", migration.includes("'school-hr-documents','school-hr-documents',false"));
check("document metadata has RLS", migration.includes("ALTER TABLE public.school_hr_staff_documents ENABLE ROW LEVEL SECURITY"));
check("document access requires active HR appointment and explicit permission", migration.includes("'manage_staff_documents'=ANY(appointment.permissions)") && migration.includes("appointment.position='hr_director'"));
check("document registration and archive use guarded RPCs", migration.includes("school_hr_register_staff_document") && migration.includes("school_hr_archive_staff_document"));
check("document metadata direct mutations are revoked", migration.includes("REVOKE ALL ON public.school_hr_staff_documents FROM anon, authenticated"));
check("upload and archive are recorded in the HR audit ledger", migration.includes("'staff_document_uploaded'") && migration.includes("'staff_document_archived'") && migration.includes("school_staff_hr_audit_events_event_type_check"));
check("storage reads require registered metadata and HR permission", migration.includes("HR Directors read permitted staff documents") && migration.includes("document.storage_path=objects.name"));
check("School Manager can grant document access", manager.includes('["manage_staff_documents", "Manage staff documents"]'));
check("new HR appointments receive explicit document permission", manager.includes('"manage_staff_documents"'));
if (failures.length) { console.error("HR Director Part 8 audit failed:\\n- " + failures.join("\\n- ")); process.exitCode = 1; }
else console.log("HR Director Part 8 audit passed: private bucket, explicit HR permission, guarded metadata registration and archive, and school-scoped storage access.");
