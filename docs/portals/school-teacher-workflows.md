# School Teacher Portal — Workflow audit and roadmap

## Role and portal separation

The **School Teacher** is a school-employed teacher account. This portal is distinct from the Individual Teacher Portal (`src/pages/TeacherPortal.tsx`). Authority derives from active school membership and the teacher's active assignments. Teachers cannot provision staff, change their own assignments, manage school structure, change grading configuration, publish official results, or access unrelated school records.

## Part 1 — foundation and current implementation audit

### Existing and confirmed in the repository

- School Teacher portal shell and separate route/page.
- Assignment query scoped to the signed-in school membership.
- Assigned section list derived from returned teaching/homeroom assignments.
- Student register limited to active students in those assigned sections.
- Subject-based teaching workflows for assessments, quizzes, homework and curriculum.
- Homeroom-specific attendance workflow.
- Assessment drafts, mark draft entry, and guarded assessment submission.
- Quiz draft creation and guarded submission/review.
- Homework creation, approval, student submission, teacher grading and feedback.
- Library resource upload and guarded submission/review.
- Behavior report submission and homeroom review.
- Class/direct messaging with guarded conversation creation and linked-parent lookup.
- Assigned staff tasks, teacher evaluations, progress visibility, and staff leave self-service.
- Core loading error state and retry; evaluation query is optional.
- Existing school teacher security tests for attendance, behavior, messaging, homework and content approvals.

### Part 1 repair made

Attendance history could select a submitted/locked session and the same lock state disabled the section and date selectors, preventing navigation to another section/date from the same screen. The lock should apply to attendance record editing/submission, not to navigation. Part 1 removes the lock from those two selectors while retaining the lock on the record controls and submit action.

### Authorization principles to preserve

- Never infer broad access from school membership alone.
- Read data only through school membership and RLS.
- Assignment-based sections are the source for teacher workspace scope.
- Subject workflow mutations must verify the teacher's assigned subject/section.
- Homeroom attendance and behavior review must require an active homeroom assignment.
- Parent contact and conversation creation use guarded RPCs.
- Approval, result publication, grading configuration and official school records remain with authorized leadership.
- Negative tests must prove cross-section and cross-school requests are rejected by the database, not merely hidden in UI.

## Part 2 — dashboard and teaching workspace

### Delivered dashboard improvements
- Replaced generic counts with actionable, real-record indicators: assessment drafts/returned records, homework action states, student submissions without a grade, outstanding overdue tasks, tasks due in the next seven days, and homeroom behavior reports needing review.
- Added dashboard action cards that navigate to the corresponding teacher workflow instead of showing passive counts only.
- Expanded the assignment overview to show section, subject/role, assignment kind, and active student count per assignment.
- Added an assigned-task summary with due dates and priority, excluding closed tasks.
- Kept all dashboard data derived from existing school membership, assignment and teacher-owned/assigned records. No mock fixtures or new backend were introduced.
- Added a dedicated static contract checker and included it in signed-in portal reliability CI.

### Boundaries / known data limitations
- The dashboard does not fabricate a teacher timetable. Schedule availability will be audited in a later integration phase and is shown only if a verified school schedule source is available.
- A submission without a grade is surfaced as a grading action; final grading authority and submission state continue to rely on existing workflow/backend permissions.
- Dashboard counts depend on successful loading of the underlying records; the existing retryable load/error behavior remains.

## Part 3 — assessments and marks

### Delivered guardrails
- Assessment creation now verifies the selected subject is actually assigned to the teacher for the selected section.
- The selected term must belong to the section's academic year.
- The grading category must match both the section grade and academic year.
- Draft mark saving validates finite numeric values within the assessment maximum.
- The teacher UI checks roster completeness and score validity before submission.
- A new database consistency trigger validates section/year/term/category alignment and requires the authenticated active teacher creator to hold the matching subject assignment.
- The guarded submission RPC now requires one mark for every active student in the section and rejects out-of-section/inactive/non-student marks, incorrect mark authors, and scores outside the maximum. Assessment and marks transition together to submitted state.
- Added pgTAP lifecycle/permission contract coverage and a static Part 3 contract checker wired into signed-in portal CI.

### Still to verify before declaring the assessment workflow complete
- Database test execution on CI, including migration reset on a clean database.
- End-to-end teacher creation → draft entry → submission → authorized review → rejection feedback → correction → resubmission → approval.
- Reviewer scope confirmation: verify the production role/permission matrix for the currently authorized academic leadership.
- Regression for transferred students and section roster changes during assessment preparation.
- Mobile and tablet assessment/mark-entry usability.

## Part 4 — questions and quizzes

### Delivered atomic quiz-authoring workflow
- Quiz creation is now performed by a single guarded server-side RPC; the browser no longer creates quiz metadata and question rows in separate requests.
- The RPC binds the caller to an active teacher membership and a matching subject assignment for the selected section.
- Submission suspension is checked server-side, including the suspension reason.
- The backend validates quiz title, difficulty, time limit, question count (1–40), question text length, option count (2–4), nonblank/unique options, answer-option membership, and point bounds (1–100).
- Quiz and question rows are created together; a validation or insert failure rolls back the entire operation.
- The resulting school quiz is marked pending review, unpublished, and not approved; teacher-authored provenance is recorded.
- Frontend validation mirrors the server checks for fast feedback but is not relied upon for authorization or integrity.
- Added pgTAP function privilege/guardrail checks and a static Part 4 checker wired into signed-in portal reliability CI.

### Remaining Part 4 verification
- Clean database migration reset and pgTAP execution on CI.
- Signed-in E2E creation with authorized teacher, unauthorized teacher, suspended teacher, invalid question payloads and rollback.
- Academic review rejection → teacher correction/resubmission → approval → student visibility tests.
- Confirm quiz assignment/submission/scoring lifecycle does not reveal answer keys before completion.

## Part 5 — homework, submissions and grading

### Delivered teacher-side lifecycle
- Homework create-and-submit now uses one guarded server RPC rather than separate client inserts and submit calls.
- The workflow uses atomic server-side creation and resubmission to avoid partial assignment state.
- Creation binds the authenticated teacher to an active membership and an exact subject/section assignment; title, instructions and maximum score are validated server-side.
- Homework stores a maximum score (default 100, configurable up to 10000) used by grading and UI validation.
- Draft and rejected homework can be edited and resubmitted through a guarded RPC. Details remain immutable outside that edit transition.
- Rejected feedback is cleared on resubmission, and review status transitions are guarded.
- Teacher grading/return uses a server RPC, requires the assigned subject teacher, validates grade against homework maximum and feedback length, and prevents edits to student response/attachment fields.
- Grade changes and corrections are logged in a private grade-history table (previous/new grade and feedback); the teacher correction RPC is the only permitted grading mutation path.
- Students can submit a written response and optional attachment; the private storage bucket limits file size/type and binds object paths to school, homework and student.
- Student upload and teacher viewing use assignment/section-scoped storage policies and short-lived signed URLs; read access also requires the attachment to be linked to a submission. Student resubmission is restricted to returned work, and submitted work is locked while awaiting grading.
- UI shows maximum points, supports edit/resubmit for draft/rejected assignments, validates grade range and feedback, and shows submission counts.
- Added pgTAP privilege/guard checks, static workflow contracts and CI integration.

### Remaining Part 5 verification
- Clean database migration reset and pgTAP execution.
- Student portal submission lifecycle and secure attachment storage/download review; this PR does not claim attachment security or upload UI is complete.
- Signed-in tests for authorized teacher, cross-section teacher, other-school user, rejected homework edit/resubmission, grading bounds and returned-work resubmission.
- Verify grade locking/correction policy and attachment access after transfer/deactivation.
- Mobile/tablet usability for submission review and grading.

## Roadmap after Part 1

1. **Part 1 — Foundation, assignment scope and permission audit:** complete the code audit, fix foundation defects, and establish CI contracts.
2. **Part 2 — Dashboard and teaching workspace:** review real dashboard signals, section/student roster completeness, schedules and operational task visibility.
3. **Part 3 — Assessments and marks:** guardrails and tests added; lifecycle and reviewer E2E verification remains.
4. **Part 4 — Questions and quizzes:** atomic server-side quiz authoring RPC and validation implemented; approval/rejection/resubmission and access-control E2E verification remains.
5. **Part 5 — Homework:** teacher-side atomic creation/edit/resubmission, maximum score, guarded grading/return, student response submission and private attachments implemented; signed-in E2E verification remains.
6. **Part 6 — Attendance:** complete this workflow with an atomic homeroom submission RPC, complete-roster and duplicate protection, date navigation, immutable submitted sessions, audited school-leadership corrections and linked-parent notifications.
7. **Part 7 — Behavior:** scoped reporting, homeroom review, private follow-ups, rejection reasons and audit history implemented; clean-reset, signed-in negative-scope and device verification remain.
8. **Part 8 — Resources:** upload/preview/download, secure storage, metadata integrity, approval and student access; teacher-side workflow implemented, with release verification tracked below.
9. **Part 9 — Communication:** teacher/student/linked-parent messaging, participant scope, delivery, unread state, realtime and failure/retry.
10. **Part 10 — Tasks, progress and evaluations:** guarded teacher task completion, immutable task history, assignment-scoped progress signals and read-only evaluation visibility.
11. **Part 11 — Integration and release QA:** responsive cross-workflow E2E and assignment-scope checks added; remaining release verification is tracked below.

## Part 7 — behavior reporting and student support follow-up

### Delivered
- Behavior reports remain limited to active teachers with an assignment in the student's current section; homeroom review remains limited to the assigned homeroom teacher and authorized school leadership.
- Rejection now requires a meaningful review reason, with a 1,000-character server-side bound and matching teacher-side validation.
- Every behavior review status or review-note change is recorded in a private audit history with actor, prior/new status, prior/new note and timestamp. Only school leadership and Extreme Admin can read this history.
- Added private student-support follow-ups linked to approved behavior reports. Supported actions include student check-in, parent meeting, learning support, counseling referral and monitoring.
- Follow-ups are assigned to the active homeroom teacher for the report's section. Creation requires an approved report, a valid future/current due date and bounded notes.
- Only the assigned homeroom teacher, authorized school leadership or Extreme Admin can update a follow-up. Completion requires a meaningful outcome; completed/cancelled items are locked.
- Follow-up creation and updates are guarded RPC-only operations. Browser clients have read-only table access; direct insert/update/delete and audit-history writes are revoked.
- Follow-up status/outcome changes are written to a private append-only audit history in the same transaction.
- The School Teacher behavior workspace now supports review feedback, follow-up assignment, due dates, progress and outcomes while retaining the existing behavior report and parent-approval notification boundary.
- Added Part 7 pgTAP coverage and a static contract checker to signed-in portal reliability CI.

### Verification still required
- Clean database migration reset and execution of the Part 7 pgTAP suite.
- Signed-in positive and negative tests for assigned subject teachers, homeroom teachers, cross-section teachers, inactive teachers, other-school users and school leadership.
- Verify rejected-report reason handling and that rejected reports cannot create follow-ups.
- Verify follow-up assignment, due-date validation, completion outcome requirement, terminal-state lock and audit visibility.
- Confirm parent notifications disclose only the approved report event and never expose private follow-up notes or outcomes.
- Desktop/tablet/mobile usability and privacy review with realistic school fixtures.

## Remaining audit items (not claimed complete)

- Live deployment verification for all teacher-focused migrations and RLS policies.
- Cross-teacher and cross-school negative database tests across each mutation/read workflow.
- Current signed-in teacher experience validation on desktop/tablet/mobile using realistic school fixture data.
- Realtime messaging and notification delivery validation.
- Detailed approval rejection/correction/resubmission path tests for each content type.
- File storage access and attachment lifecycle validation.
- Attendance lock and correction procedures with date-navigation regression coverage.
- End-to-end smoke test through every teacher workflow before final completion.

Part 1 is a foundation audit/repair; it does **not** claim the whole Teacher Portal is finished.

## Part 6 — attendance submission and correction

### Delivered
- Teacher attendance submission now uses one atomic server-side RPC. The browser no longer creates a session, upserts records and submits the session as separate requests.
- The RPC requires an authenticated active School Teacher with an exact active homeroom assignment for the selected section.
- The server checks that the payload contains every active student in the section exactly once, rejects students outside the section, validates attendance status and note length, and disallows future dates.
- A unique section/date session is created safely under concurrent submissions and locked while the transaction writes the complete roster. Submitted or locked sessions cannot be submitted again.
- Submission timestamps continue to be generated by the existing database trigger, not the browser clock.
- Linked parents receive attendance notifications in the same transaction as successful submission.
- Added a private attendance correction history. Only authorized school managers/admins can correct a submitted record through a guarded RPC; each correction records previous/new status and note plus a required reason. Parent contacts are notified of the correction.
- Teacher UI retains section/date navigation and read-only submitted sessions, and now calls only the atomic submission RPC.
- Added pgTAP privilege, assignment-scope, roster completeness, duplicate-session, notification and correction-audit contracts plus a static checker in portal CI.

### Verification still required
- Clean database migration reset and execution of the Part 6 pgTAP suite.
- Signed-in E2E for authorized homeroom teacher, non-homeroom teacher, inactive teacher, cross-section/cross-school requests, incomplete/duplicate roster payloads and concurrent same-date submission.
- Signed-in leadership correction test with audit-history visibility and parent notification.
- Verify linked-parent notifications appear in the actual parent portal and mobile push delivery, not only in the database notification table.
- Desktop/tablet/mobile attendance workflow review and regression for history navigation.


## Part 8 — resources and library

### Delivered
- Expanded the School Teacher resource workspace with real submission counts, status filtering, search, resource metadata and review feedback.
- Teachers can also preview and download approved resources shared to their assigned subjects/sections. Pending and rejected items from other teachers are not shown in the teacher workspace; correction actions remain limited to the submitting teacher.
- Added private PDF preview through short-lived signed storage URLs and direct download through the existing permission-checked storage client. The library buckets remain private; no public bucket or bypass URL was introduced.
- Retained the existing 50 MB PDF validation and guarded school submission RPC. Uploads remain pending until the existing authorized school review workflow approves them.
- Added correction of rejected resource metadata and a guarded resubmission RPC. The RPC requires the original active teacher to retain the matching subject/section assignment, accepts only draft/rejected items, preserves immutable school ownership and scope, and atomically returns both the resource and its moderation record to pending.
- Added database privilege/function-contract tests and a static School Teacher Part 8 checker to signed-in portal reliability CI.
- No mock data, new storage bucket, or replacement backend was introduced.

### Verification still required
- Clean database reset and Part 8 pgTAP execution on CI.
- Signed-in positive and negative tests for assigned teacher, wrong subject/section, inactive teacher, cross-school user and other teacher attempting to preview, download, edit or resubmit.
- Verify approved resource visibility for enrolled students and linked parents, and verify pending/rejected content remains hidden from them.
- Verify the existing academic review queue can approve/reject a resource and that review feedback reaches the submitting teacher.
- Desktop/tablet/mobile upload, preview, download and correction usability, including large and malformed PDF handling.


## Part 9 — communication and messaging

### Delivered
- Added server-verified unread counts for every conversation the active School Teacher can access.
- Added idempotent per-message read receipts using the existing school_message_reads table.
- Unread counts exclude the teacher's own messages and count only messages in RLS-authorized school conversations.
- Added Supabase Realtime publication for school messages and live inbox refresh while the teacher portal is open.
- Improved the teacher inbox with unread badges, total unread count, last activity time, and a responsive message composer.
- Added message length validation, send-in-progress protection, and automatic read marking when a teacher opens a conversation.
- Message bodies are capped at 10,000 characters in the teacher composer and match the existing database constraint.
- Reused existing school conversation, parent-link, assignment, RLS, parent-notification, and Supabase infrastructure. No replacement messaging backend or mock data.

### Security and verification boundaries
- Both new RPCs verify the authenticated user owns the supplied active teacher membership in the requested school.
- Read marking is allowed only for conversations the teacher can currently access.
- Unread counts are limited to accessible conversations and messages from other participants.
- Direct teacher conversations remain restricted to students in assigned sections and parents linked to that student.
- CI validates the new migration, pgTAP privilege/function contracts, static portal contracts, signed-in desktop/mobile workflows, and application builds.


## Part 10 — tasks, student progress and evaluations

### Delivered
- Teacher task updates now use the guarded `school_teacher_update_assigned_task` RPC rather than direct browser table updates.
- The RPC requires the caller's own active School Teacher membership and the exact task assignment, permits only the supported `open/in_progress/returned` to `in_progress/submitted` transitions, and rejects submissions without a meaningful response.
- Task responses are bounded to 4,000 characters on the server and in the teacher composer. Duplicate submissions are prevented while a task update is in flight.
- Added append-only task lifecycle events for assignment, progress start, submission, verification, return and cancellation. Teachers can read history only for tasks visible to their membership; clients cannot insert, edit or delete event records.
- Expanded the task workspace with open, awaiting-review, verified and overdue counts, submission timestamps, task history and a clear read-only boundary for assignment details.
- Expanded student progress with approved assessment averages and graded homework averages, while explicitly identifying these as teacher-scoped signals rather than official report-card results or school-wide rankings.
- Kept staff evaluations read-only for the evaluated teacher membership; Manager staff-performance evaluations and Admin academic-work reviews remain protected by the existing evaluation RLS and immutable-table grants.
- Reused the existing school staff task and evaluation tables. No new backend, mock data or replacement workflow was introduced.
- Added Part 10 pgTAP coverage and a static contract checker to signed-in portal reliability CI.

### Verification still required
- Clean database reset and execution of the Part 10 pgTAP assertions.
- Signed-in tests for an assigned teacher, another teacher in the same school, an inactive teacher and a user from another school attempting task updates or task-history reads.
- Verify returned-task correction and resubmission, response bounds, duplicate/concurrent submission handling, and task-history event ordering.
- Confirm the task assigner can verify or return submitted work through the existing School Manager/Admin workflow and that those decisions appear in the teacher's task history.
- Verify progress values against approved assessment marks and graded homework for realistic multi-section fixtures, including students without records and teachers with subject-only versus homeroom assignments.
- Verify evaluation visibility for the evaluated teacher and authorized leadership, and confirm unrelated teachers cannot read evaluation notes.
- Desktop, tablet and Android signed-in review of task, progress and evaluation screens.


## Part 11 — integration and release QA

### Delivered
- Added an end-to-end School Teacher workflow suite using the isolated CI School Teacher account and real local Supabase data.
- The responsive navigation test visits all 13 teacher workspaces on desktop, tablet and mobile and fails on uncaught browser runtime errors.
- Assignment-boundary coverage verifies the seeded teacher sees only the assigned Grade 9 · A / Mathematics class and CI Student in the assessment, behavior and messaging workflows.
- The subject-only teacher fixture is explicitly denied the homeroom attendance submission path and sees the no-homeroom state.
- Progress is checked for its teacher-scoped, non-official-results disclosure; leadership-only teacher assignment, school structure and results-publication navigation must not appear in the teacher portal.
- Registered the Part 11 static contract checker in signed-in portal reliability CI. The existing pipeline runs the new Playwright spec on desktop and mobile Chromium and retains tablet checks within the spec.
- Reused the existing CI authentication, seeded school, Supabase backend and Playwright setup. No production data, mock records, new backend or permission expansion was introduced.

### Verification still required before declaring the entire School Teacher portal release-complete
- Exercise positive and negative database authorization with separate assigned, unassigned, inactive and cross-school teacher identities for every mutation and private read workflow. Existing pgTAP privilege/function checks are not a substitute for all identity-level RLS behavior.
- Add realistic seeded lifecycle fixtures for assessment approval/return/resubmission, quiz moderation, homework grading/return/resubmission, attendance correction, behavior follow-up, resource approval/download, message read receipts, task verification/return and evaluation privacy; verify both teacher and leadership sides.
- Verify private storage object access after teacher assignment changes, student transfer/deactivation and linked-parent access changes.
- Verify actual parent/student inbox and push delivery for attendance, behavior, resource and communication events.
- Complete a production-account review on supported desktop/tablet/Android devices using authorized school test accounts. CI uses isolated fixtures and does not prove live production delivery or configuration.
- Confirm the production deployment includes all merged School Teacher migrations and policies before release sign-off.


## Part 12 — identity-level authorization verification

### Delivered in this phase
- Extended the isolated local Supabase CI seed with distinct School Teacher identities: an assigned teacher, an active but unassigned teacher, a suspended teacher whose prior assignment remains in the fixture, and a teacher assigned only in a separate school.
- Added a Playwright authorization matrix that signs in as each identity independently and checks assignment visibility, student-roster visibility and the guarded atomic quiz-authoring RPC against the target school's Grade 9 · A / Mathematics section.
- The assigned teacher must be able to read the assigned roster and create a quiz. Unassigned, suspended and other-school teachers must see no target-school assignment or student record and must be rejected by the quiz RPC.
- Registered the School Teacher responsive and identity-scoped Playwright suite as an explicit CI step. Part 11's spec existed but the reliability workflow invoked only `signed-in-portals.spec.ts`; this phase closes that execution gap rather than assuming file presence means the test ran.
- All fixtures remain confined to the ephemeral local Supabase CI database. No production records, application permissions, migrations or backend services are changed.

### Remaining release verification
- Extend identity-matrix coverage from quiz authoring to assessment submission/review, homework create/edit/grade, attendance submission/correction, behavior review/follow-up, resource preview/download/resubmission, messaging/read receipts and task/evaluation privacy.
- Add lifecycle fixtures for returned/rejected content and student transfer/deactivation, then verify private storage access after each scope change.
- Verify parent/student inbox and push delivery using authorized test accounts on desktop/tablet/Android.
- Confirm production has all merged School Teacher migrations and policies before final release sign-off.

Part 12 is a focused first identity matrix, not a claim that every School Teacher mutation and private read path has been exhaustively tested.
