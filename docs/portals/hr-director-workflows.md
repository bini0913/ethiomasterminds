# HR Director / Business Manager workflows

This document defines the school-wide HR Director / Business Manager portal and its authority boundaries. The active component is `src/pages/HRDirectorPortal.tsx`, rendered by `SchoolLeadershipPortal.tsx` for an active `hr_director` appointment.

## Authority model

- The HR Director is a school-wide leadership appointment held by an active School Finance membership.
- The School Manager appoints the HR Director and controls the appointment's permission set.
- The HR Director owns workforce administration and financial oversight/communication workflows.
- Finance staff prepare invoices, fee structures, record payments, issue receipts, and maintain the financial ledger.
- The HR Director reviews and publishes Finance-prepared invoices to parents, then ensures parent notifications are sent. Publishing must be a separate, audited action; invoice creation must not notify parents before publication.
- The HR Director has school-scoped visibility into income/collections, invoice balances, payment records, receipts, financial reports, and audit history, with practical filters and exports.
- HR Director financial oversight is not authority to create or edit fee structures, record or reverse payments, alter invoice totals, alter receipts, or change ledger entries. Those actions remain with Finance.
- Academic Director owns academic oversight. HR financial visibility must not expose marks, answer keys, academic performance notes, or unrelated student records.
- No new backend, mock data, or parallel finance ledger may be introduced. Reuse the existing school finance tables, parent links, notification system, audit events, and reporting data.

## 1. HR overview

Show live school-scoped workforce and financial indicators:
- Active and suspended staff, by supported staff role.
- Open staff tasks and recorded evaluations when the appointment has the relevant permissions.
- Invoice counts and totals grouped by currency.
- Published, awaiting-publication, partially paid, paid, overdue, and outstanding invoice counts/totals where the source data supports each state.
- Confirmed income/collections grouped by currency.
- Recent receipts and finance activity.
- Clear empty, loading, permission-denied, and retry states. Never substitute sample figures.

## 2. Staff directory and HR operations

- Search and filter school staff by name, username, role, status, division/grade, and assignment when those fields are available.
- View staff memberships, profile details relevant to employment, assignments, and employment status.
- Review existing staff evaluations and task follow-through.
- Recruitment, onboarding, staff assignments, attendance, leave, contracts, and performance workflows must use real school-scoped records and audited actions. Do not add visual-only controls or create duplicate employee records.
- Account creation, school membership changes, leadership appointments, and role/permission changes remain under the School Manager unless a specific workflow is explicitly delegated.

## 3. Finance-prepared invoice review and publication

1. Finance creates fee structures and generates student invoices through the existing School Finance workflow.
2. New invoices remain unpublished until the HR Director reviews them.
3. The HR Director can inspect invoice number, student billing identity, grade/section, description, amount, currency, due date, and preparation status.
4. The HR Director publishes an eligible invoice using a guarded server-side action.
5. Publication is recorded in the finance audit history with actor, timestamp, invoice, and publication event.
6. Only after successful publication does the system create parent notifications for the active parent links for that student.
7. Parents can see only published invoices belonging to their actively linked students.
8. Repeated publish requests must be idempotent and must not send duplicate notifications.
9. Invoices with invalid school scope, no active parent link, or an invalid state must fail safely with a clear explanation.
10. HR Director cannot change invoice amount, payment totals, due date, fee structure, or ledger state during publication.

Existing historical invoices must remain visible to their linked parents during rollout. The publication implementation must preserve existing payment statuses and not confuse publication status with paid/partial/unpaid status.

## 4. Parent finance notifications

- Publication sends an in-app parent notification to every active parent link for the invoiced student.
- The notification identifies the invoice and due amount/date without exposing another student's information.
- Payment notifications and receipt availability continue to be generated from the existing confirmed-payment workflow.
- Notification failures must be visible and retryable without duplicate publication or duplicate notifications.
- Notification history and publication audit events must be inspectable by authorized school staff.

## 5. Financial visibility, receipts, reports, and filters

The HR Director receives read-only access to the school's actual finance records:
- Invoice register, including publication state, payment state, paid amount, outstanding balance, due date, grade/section, and student billing identity.
- Confirmed and reversed payments, payment method, reference, receipt number, received date, and recorded-by identity where permitted.
- Receipt details and printable/downloadable receipt output based on the existing receipt record; never fabricate or renumber receipts.
- Income/collection summaries and trends, grouped by currency.
- Outstanding and overdue balances, payment completion, collection summaries, and other reports already supported by the school finance ledger.
- Finance audit history and invoice publication history.

Filters should include the available dimensions: date range, academic year, invoice/payment status, publication status, grade, section, payment method, currency, and search by invoice/receipt number or student billing identity. Reports should support CSV export and browser printing where useful.

Amounts in different currencies must never be combined. Reversed payments must be excluded from confirmed income and clearly identified in payment history. A receipt is valid only when backed by the existing payment ledger.

## 6. Permission and security requirements

- Every read and mutation is constrained to the active school and an active HR Director appointment.
- The backend, not only the UI, verifies appointment position, active membership, date range, and explicit appointment permission.
- Introduce narrowly named permissions for invoice publication and finance-detail/report visibility; do not infer access from the generic Finance app role alone.
- Finance mutations remain unavailable to HR Director.
- Parent invoice/payment visibility is restricted to invoices whose publication state is published and whose student is actively linked to that parent.
- All publication and notification actions are audited and idempotent.
- Keep security-definer functions on a fixed search path, revoke public/anonymous execution, grant only authenticated execution, and validate school ownership inside every function.
- No cross-school reads, unrestricted student data, answer content, or private academic records.

## 7. Delivery plan

1. Foundation and permissions audit.
2. Finance-prepared invoice review, guarded publication, audit history, and parent notifications.
3. Full read-only finance register: income, invoices, payments, receipts, and filters.
4. Financial reports, grouped totals, CSV/print exports, and audit review.
5. Staff directory and workforce records.
6. Recruitment/onboarding, assignments, attendance, and leave workflows using existing school infrastructure.
7. Performance, contracts/documents, staff tasks, and HR notifications.
8. Final portal integration, role isolation, security, responsive UI, and end-to-end reliability audit.

## Current baseline discovered during Part 1

- The HR Director is rendered from the school leadership portal when the active appointment position is `hr_director`.
- The appointment must belong to an active Finance membership.
- The current HR portal has staff directory, evaluations/tasks, and a read-only finance summary that links to School Finance.
- The existing school finance ledger already stores fee structures, student invoices, payments, receipt numbers, and finance audit events.
- The current invoice-created trigger sends parent notifications immediately when Finance generates an invoice. This must be changed in the invoice-publication part so parents are notified only after HR Director publication.
- The existing Finance workflow remains the source of truth for fee preparation, payments, reversals, and receipts.


## Part 2 implementation — invoice review and publication

- Added `published_at` and `published_by` to school invoices. Existing invoices are grandfathered as published to preserve historical parent access.
- Finance-generated invoices created after this migration remain unpublished and do not notify parents at insert time.
- Added the school-scoped `school_hr_get_invoice_publication_queue(p_school_id)` RPC. It requires an active HR Director appointment, Finance membership, and `view_finance_summary`; it returns invoice fields plus only the billed student's display name and grade.
- Added `school_hr_publish_student_invoice(p_invoice_id)`. It locks the invoice, verifies the active HR Director appointment and permission, requires at least one active linked parent account, and is idempotent for already-published invoices.
- Publication updates only publication metadata. It does not modify invoice amount, paid amount, balance, status, fee structure, payments, or receipt numbers.
- Parent notifications are now created only on the transition from unpublished to published. Notification insertion and publication occur in the same database transaction, so a notification error rolls back the publication rather than silently publishing without notifying.
- Payment/receipt notifications are held until the related invoice is published. If Finance recorded a payment before publication, its confirmed receipt notification is sent together with the invoice publication; later confirmed payments notify parents through the existing ledger trigger.
- Invoice publication is written to the existing school finance audit ledger.
- Parent invoice and payment/receipt access now requires the invoice to be published. Finance, School Manager, authorized HR Director, and Extreme Admin visibility remains governed by their existing school permissions.
- HR Director portal now has an Invoice Publication workspace with a searchable review queue, student/grade identity, invoice amount and balance, due date, publication status, and guarded Publish to parents action.
- The School Manager remains responsible for granting the HR Director's existing `view_finance_summary` appointment permission. Finance remains responsible for preparing fee structures, recording/reversing payments, and issuing receipts.
- Added database and portal reliability contract tests for role checks, school scope, idempotence, publication timing, parent visibility, audit events, and denial of direct invoice updates.


## HR Director Part 3 — Financial reporting and oversight

The HR Director Finance Overview now provides a permission-gated, read-only reporting workspace over the active school's existing invoice and confirmed payment records. Filters include invoice issue-date range, grade, currency, and invoice status. Summary cards report filtered invoice count and value, confirmed payment totals (using payment received date), and remaining balances. The filtered invoice register provides invoice/student/grade, amount, paid, balance, status, and due-date detail. CSV export includes invoice rows and matching confirmed payment rows, including receipt number and payment method. No ledger mutations are introduced; payment recording, reversals, fee setup, and receipt operations remain in the School Finance workflow.


## HR Director Part 4 — Workforce oversight

- Staff directory search now combines text search with school role and active/suspended membership filters.
- Filtered directory results can be exported to CSV with username, role, status, grade label, and membership creation date.
- Staff evaluation records can be filtered by search text, evaluation type, and rating, and exported to CSV with period and recorded-date metadata.
- Evaluation records remain read-only in HR Director. Entry and role/appointment changes continue through the School Manager-authorized workflows; this part does not add a permission bypass or backend mutation.
- Staff tasks remain viewable through the existing manage_team_tasks appointment permission. The task assignment/verification workflow is planned for a separately audited stage so backend authority can be safely designed and tested.


## HR Director Part 5 — Staff task oversight

- The Staff Performance workspace now includes a task register over the existing school-scoped `school_staff_tasks` records.
- HR Directors with the existing `manage_team_tasks` appointment permission can search task title, description, type and assigned staff, and filter by task lifecycle status, priority and task type.
- The filtered task register can be exported to CSV with assignee, type, priority, status, due date and creation timestamp.
- This is read-only oversight. Task assignment and verification remain within the existing School Manager/authorized assigner workflow because the current database trigger explicitly limits those mutations; this stage does not bypass that protection.


## HR Director Part 6 — Staff attendance and leave

- Added a separate school-scoped staff attendance register. HR Directors with `manage_staff_attendance` can record present, absent, late or excused status for active staff for a selected date. It does not reuse or modify student classroom attendance.
- Staff can submit leave requests for their own active school membership through the guarded `school_staff_submit_leave_request` RPC. Supported types are annual, sick, personal, maternity/paternity, unpaid and other.
- HR Directors with `review_staff_leave` can review pending requests and record an approval or rejection with a review note. The RPC verifies the active HR Director appointment, Finance membership and school scope.
- Attendance and leave tables use row-level security and deny direct authenticated inserts/updates. Mutations run through narrow security-definer RPCs with fixed search paths.
- Attendance entries and leave submissions/decisions are written to `school_staff_hr_audit_events`. The audit register is readable only by HR appointments with the corresponding attendance or leave permission.
- Newly provisioned HR Director appointments receive the two explicit permissions by default. Existing appointments need the School Manager to update their permissions through the supported leadership workflow before these sections appear.
- This stage does not create or change staff accounts, payroll, contracts, or student attendance records. Leave submission is exposed as a backend workflow for staff; a staff-facing self-service screen can be completed as a subsequent integration stage.


## HR Director Part 7 — Performance notifications

- Staff evaluations remain read-only for HR Directors and are loaded only when the appointment has the dedicated `view_staff_evaluations` permission. The permission check matches the existing evaluation row-level security policy.
- New staff leave requests create an in-app notification for active HR Director appointments with `review_staff_leave` in the same school. Approval or rejection creates a decision notification for the requesting staff member.
- New staff evaluation records create a notification for the evaluated staff member and an oversight notification for active HR Directors with `view_staff_evaluations`.
- HR Directors receive a school-filtered notification inbox backed by the existing `notification_events` table. Read updates are restricted to the signed-in user's own notification rows.
- Notification messages intentionally omit leave reasons, review notes and evaluation notes. Existing notification RLS remains in force; clients cannot insert notification events directly.
- Staff tasks continue to use the existing read-only oversight workflow from Part 5. Employment contracts and document storage are not represented as complete in this stage and require a separate private-storage permission and retention design.


## HR Director Part 8 — Secure staff document foundation

- Adds the explicit `manage_staff_documents` leadership permission. The School Manager can grant or revoke it through the existing audited leadership-permission workflow, and newly provisioned HR Director appointments receive it by default.
- Creates a dedicated private `school-hr-documents` storage bucket restricted to PDF, JPEG and PNG files up to 20 MB.
- Adds school-scoped document metadata for employment contracts, appointment letters, qualifications and other staff records. File contents remain in private object storage; the database stores metadata and the private object path only.
- Upload registration and archiving use guarded RPCs that verify the active HR Director appointment, Finance membership, explicit permission, staff membership school scope, file type, file size and object path.
- Authenticated users cannot directly insert, update or delete document metadata. Storage reads require a matching registered document and the same active HR permission. Unregistered uploads can be cleaned up by an authorized HR Director.
- Archived documents remain retained in private storage and in the metadata register; this stage does not permanently delete employment records.
- This increment establishes and tests the secure backend boundary. The HR Director upload, preview/download and archive interface is a subsequent UI integration step; no visual-only document controls are claimed complete.


## HR Director Part 9 — Staff document workspace

- Adds a permission-gated Staff Documents workspace for HR Director appointments with `manage_staff_documents`.
- HR Directors can upload employment contracts, appointment letters, qualifications and other supported staff documents for staff in their own school.
- Uploads accept PDF/JPEG/PNG up to 20 MB, use the private bucket and register metadata through the guarded `school_hr_register_staff_document` RPC. If registration fails, the client attempts to remove the unregistered object.
- The register supports active/archived filters and search by title, filename and staff member. Preview/download requests a 60-second signed URL from private storage.
- Archiving requires a reason and calls `school_hr_archive_staff_document`. It retains the file and audit history rather than permanently deleting employment records.
- Storage access remains controlled by the Part 8 RLS policies and active HR Director permission. The interface does not expose public object URLs or direct metadata mutations.


## HR Director Part 10 — Document expiry monitoring

- The Staff Documents workspace now identifies active documents that have expired or are due to expire within the next 30 school-local calendar days.
- HR Directors can filter the register to expiring and expired records and see the status beside each affected document.
- Expiry monitoring is derived from the existing `expiry_date` metadata; it does not create duplicate records, send unconfigured automated notices, suspend staff, or alter employment status.
- Archived documents are excluded from active expiry counts. Existing private storage, signed-link access, archive retention, and audit controls remain unchanged.


## HR Director Part 11 — Staff leave self-service

- Added a shared My Leave workspace to the school Teacher, Finance and leadership portals, and to the HR Director's own leave area.
- Staff submit annual, sick, personal, maternity/paternity, unpaid or other leave requests through the existing `school_staff_submit_leave_request` RPC. The client does not write directly to the protected leave table.
- Staff history is queried by the signed-in user's active school membership and school. Existing row-level security independently restricts each staff member to their own requests; authorized HR reviewers retain the school-scoped review register.
- The workspace shows request status, submission time, review time and any HR review note. Existing notification triggers continue to inform staff when a request is decided.
- Added a separation-of-duties guard: an HR Director cannot approve or reject a leave request submitted under their own membership. The HR interface also hides decision controls for that request; another authorized reviewer must decide it.
- Leave decisions do not alter payroll, attendance or employment status.


## HR Director Part 12 — Workforce insights and analytics

- Added a Workforce Insights workspace combining the active school's recorded staff membership, staff attendance, leave requests, staff evaluations and employment-document metadata.
- Attendance summaries use recorded entries from the most recent 30 calendar days and distinguish present, absent, late and excused records. They do not infer expected shifts or calculate unsupported attendance percentages.
- Leave summaries show the existing pending, approved and rejected request counts.
- Evaluation insights calculate the average of recorded ratings and identify entries rated 2/5 or below for human follow-up. They do not make employment decisions or modify evaluations.
- Document expiry signals are derived from active registered document metadata. No sample figures or cross-school data are introduced.

## HR Director Part 13 — Performance review and development follow-up

- The performance workspace now has a consolidated view of existing evaluation ratings and periods, plus an explicit follow-up signal for low-rated records.
- HR Directors can continue to filter and export evaluation records and monitor the existing staff-task register.
- This increment does not invent training enrollment or coaching-plan records: no authoritative school-wide development data model or corresponding appointment permission currently exists. A future development module must be approved and implemented with its own school-scoped records and audited permissions before HR can manage it.
- The HR insights view is read-only and never changes staff status or appointment permissions.

## HR Director Part 14 — Employment and contract lifecycle visibility

- The Employment & Compliance workspace uses the existing private staff-document register to track employment contracts, appointment letters and qualification documents.
- Active documents are ordered by expiry date; expired and next-30-day records are highlighted for human renewal review.
- Active staff with no active contract or appointment-letter file are identified as record-coverage gaps, not automatically treated as noncompliant or ineligible for work.
- The workspace does not create duplicate employee records or change staff membership, transfers, role assignments, appointments, suspension or termination. Those actions remain in the School Manager's audited workflows.

## HR Director Part 15 — HR compliance and audit oversight

- The HR Director can review the latest school-scoped HR audit events for attendance, leave and staff-document activity when the appointment has at least one matching HR permission.
- The audit timeline displays actor, staff subject, event type and timestamp only. It does not expose document contents, leave reasons, review notes or raw audit JSON.
- The audit read policy already supports the HR document permission in addition to attendance and leave permissions; the UI uses that existing policy and does not add direct table writes.
- Record-coverage and expiry indicators are informational review prompts, not legal determinations or automatic employment actions.

## HR Director Part 16 — Final integration and security completion

- Added the final Workforce Insights and Employment & Compliance workspaces to the HR Director navigation.
- Attendance history is queried only for the active school and only when staff-attendance permission is granted. HR audit history is queried only when the appointment has attendance, leave-review or staff-document permission.
- The final workspaces are read-only and reuse the existing school records, RLS policies and audit events. No mock data, parallel ledger, new backend service, staff-account mutation or permission bypass is introduced.
- The signed-in portal CI now includes a dedicated static contract audit for these integrations. Existing clean-database migrations, pgTAP tests, desktop/mobile signed-in tests, TypeScript, lint, web build, Android and Windows checks remain required before merge.
