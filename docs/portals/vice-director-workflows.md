# School Vice Director workflows

## Role and reporting line

The Vice Director is appointed by the School Manager to support the Division Director in one assigned division: KG, Elementary, Middle School or High School. The Vice Director works under the Division Director's direction and does not inherit the Director's full authority.

The portal must use the active leadership appointment, its assigned division, explicit permissions, existing school memberships and database row-level security. A school-wide or missing division scope must never be interpreted as permission to read all school records.

## Part 1 — dedicated coordination workspace

- Adds a Vice Director-specific Division Coordination page to the existing role-gated School Leadership Portal.
- Shows the assigned division and appointment dates, plus student/staff/task indicators sourced from records already visible to the appointment.
- Displays current teacher assignment coverage from the existing teacher-assignment records.
- Provides shortcuts to existing permission-gated attendance, academic review, team-task, student-support and reporting workspaces.
- Explains the reporting line and authority boundaries in the workspace.
- Keeps account creation, student lifecycle changes, class-section creation, teacher assignment changes, leadership appointment changes and official division result publication restricted to their existing authorized workflows.
- Adds a signed-in portal static contract audit for the Vice Director workspace.
- Does not create mock data, a new global role, a duplicate backend, new table grants, or a permission bypass.

## Responsibilities and authority boundaries

The Vice Director coordinates operational follow-up delegated by the Division Director, monitors visible teacher assignment coverage, follows attendance and academic-review queues where permitted, supports student-support follow-up, and escalates decisions outside the appointment's permissions.

The Division Director retains division-wide accountability and controls division structure, student and staff provisioning, class sections, teacher assignments, result verification/publication and Team Leader management. The School Manager appoints, suspends, replaces and changes permissions for leadership appointments. The Academic Director retains cross-division academic oversight and policy.

## Part 2 — least-privilege appointment defaults

New Vice Director appointments receive a dedicated default permission profile instead of inheriting the Division Director's standard permission list.

Default capabilities:
- View students and staff within the appointment's authorized division scope.
- View and correct attendance through the existing audited attendance-review workflow.
- View academic progress and review assessments through existing guarded workflows.
- View curriculum coverage, manage visible team follow-up, and view scoped reports.

Not granted by default:
- Examination-result review/publication permission (`review_results`).
- Team-task assignment permission (`assign_team_tasks`).
- Division structure, class-section, teacher assignment, student/staff provisioning, leadership appointment or school-wide authority.

The School Manager may explicitly grant additional supported permissions through the existing Leadership Team permission editor. Granting a permission does not bypass database RLS or RPC authorization. Result publication remains protected by the Division Director-only route and backend workflow. Existing appointments are not silently changed by this default-profile update.

## Part 3 — daily operational review and escalation

The Division Coordination workspace includes a live operational review queue built from existing school records visible to the appointment:

- Attendance sessions that remain open for the current school-local date.
- Assessment submissions awaiting review.
- Student-support records visible through the appointment's discipline permissions.
- Open team tasks visible through the appointment's task permissions.
- Direct navigation into the existing attendance, academic, student-support and task workspaces.

The queue is a read-only coordination summary. It does not mark records complete, alter attendance, approve assessments, change student-support outcomes, assign tasks or publish results. The Vice Director reviews records through the existing guarded workflows and escalates unresolved matters to the Division Director. Counts are not presented as performance judgments and are never expanded beyond the records returned by the existing permission and row-level-security scope.

## Part 4 — handoff summary export

The Vice Director can export a CSV handoff brief from the Division Coordination workspace for review with the Division Director. It contains school/division scope, generation timestamp and permission-gated operational indicator counts for attendance follow-up, assessment review, student-support records and open tasks.

The export deliberately contains no student names, usernames, case notes, reasons or record-level details. Unauthorized categories are labeled as not authorized rather than reported as zero. The CSV is an indicator summary only; it is not an official result report, does not change any workflow state and does not replace the guarded source workspaces.


## Part 5 — structured escalation and director handoff

- Vice Directors can create division-scoped escalation requests for attendance, academic, student-support, staff follow-up, operations or other matters.
- Escalation targets (when supplied) must be within the assigned division: students via configured grade mapping and staff via active division teacher assignments. The target field is optional to support operational issues.
- The Division Director can acknowledge, return for clarification or resolve the escalation. Resolved items are closed against further review actions.
- The workflow is backed by dedicated RPCs and row-level security; direct table access is revoked. Active appointments and exact division scope are checked at action time.
- Escalation text is intended for concise operational summaries and requested actions. Avoid unnecessary sensitive details; this feature is not a substitute for confidential source records.
- Part 6 adds the scoped Vice Director submit/list workspace and Division Director acknowledge/return/resolve controls. Notification delivery is not yet integrated; users refresh the workspace to see status changes.


## Part 6 — escalation workspace

- Vice Directors can submit structured escalations from the portal and track their status and Director response.
- Division Directors can acknowledge, return for clarification or resolve open escalations from their assigned division.
- The client uses the protected escalation RPCs only; it does not write directly to the table.
- Notification delivery is not connected in this increment. The workspace supports manual refresh and makes this limitation visible.

## Part 7 — student oversight

- Adds a dedicated read-only Vice Director student oversight workspace, available only when the appointment has the student-view permission.
- Shows live active-student scope, grade distribution and permission-gated attendance, support and assessment indicators.
- Lists attendance follow-up using the loaded attendance records and mapped sections, plus support indicators when authorized.
- The page does not provision accounts, modify enrollment, expose credentials, change behavior records or publish official results. All underlying records continue to rely on existing school/division scope and row-level-security.


## Part 8 — staff oversight

- Adds a permission-gated read-only teacher coverage register for the Vice Director's assigned division.
- Shows active visible teachers, current visible section/subject assignments and teachers with no assignment visible for follow-up with the Division Director.
- Assignment rows are filtered to section IDs returned in the current division-scoped workspace.
- Does not create or deactivate staff accounts, appoint leadership, edit assignments, or perform HR decisions.

## Part 9 — academic monitoring

- Adds a division-scoped read-only summary of assessments and homework by subject, submitted assessments awaiting review (only when review permission exists), and overdue homework.
- Lists visible homework items and their status/due dates to support teacher follow-up.
- Does not change assessment/homework records, marks, averages, ranks or official results. Existing permission-guarded review workflows remain the only action route.
- Counts are limited to the sections and records loaded through the current appointment scope; unavailable review permissions are shown as unavailable, not zero.
