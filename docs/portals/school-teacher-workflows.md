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

## Roadmap after Part 1

1. **Part 1 — Foundation, assignment scope and permission audit:** complete the code audit, fix foundation defects, and establish CI contracts.
2. **Part 2 — Dashboard and teaching workspace:** review real dashboard signals, section/student roster completeness, schedules and operational task visibility.
3. **Part 3 — Assessments and marks:** verify lifecycle, validation, category/term alignment, drafts, submission, rejection, correction/resubmission, approval and publication boundaries.
4. **Part 4 — Questions and quizzes:** question format coverage, atomic draft creation, approval/rejection/resubmission and access control.
5. **Part 5 — Homework:** teacher assignment, student submissions, attachment security, grading/feedback, returned work and overdue visibility.
6. **Part 6 — Attendance:** homeroom-only, duplicate protection, date navigation, record locking, authorized corrections and parent notifications.
7. **Part 7 — Behavior:** scoped reporting, homeroom review/follow-up, privacy and audit history.
8. **Part 8 — Resources:** upload/preview/download, secure storage, metadata integrity, approval and student access.
9. **Part 9 — Communication:** teacher/student/linked-parent messaging, participant scope, delivery, unread state, realtime and failure/retry.
10. **Part 10 — Tasks, progress and evaluation:** teacher tasks, student progress signals, evaluation visibility and leave integration.
11. **Part 11 — Integration and release QA:** cross-workflow validation, RLS negative tests, desktop/mobile, Android, Windows and full reliability checks.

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