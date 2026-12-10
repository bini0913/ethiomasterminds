# School Student Portal Workflow Contract

## Purpose and boundaries

The School Student Portal is the student's school-management workspace. It is distinct from the individual learning experience (Student Dashboard, Learn, quizzes, study tools, XP and achievements). The school portal must use the active school membership and must never expose another student's school records.

School fees are handled by School Finance and parent-facing finance views. An unpaid invoice must never block student authentication, school portal access, lessons, assessments or learning resources.

## Student identity and access

- Require an authenticated account with the student role and an active student membership for the selected school.
- Resolve the student's school, grade, section and school username from the active membership, not from client-supplied IDs.
- Keep all queries school-scoped and student-scoped. Database RLS and guarded RPCs are the security boundary; UI filters are not authorization.
- A student must not read another school's membership, attendance, behavior, academic results, homework submissions, conversations, messages or private attachments.
- A suspended or revoked membership must not retain access through stale client state or previously selected conversations.
- Switching school/membership must clear old records and messages before rendering the new membership's data.

## Academic results

- Show only official term results whose status is `published`.
- Display subject average, letter grade, subject rank, term, overall average and overall rank when supplied.
- Draft, calculated-but-unpublished and rejected marks/results must remain hidden.
- Results must remain scoped to the student's membership and school.

## Attendance and behavior

- Show only the student's own attendance records, with session date, attendance status and note.
- Show only approved behavior reports; pending and rejected reports remain private.
- Large histories must be paginated or loaded incrementally; no silent fixed-size truncation.

## Homework and assignments

- Show only approved assignments for the student's active section and school.
- Allow a student to submit a response and an optional supported attachment within the stated size limit.
- A submission is tied to the authenticated student's active membership and the selected approved assignment; clients cannot submit for another student or another section.
- Prevent edits after submission or grading where the workflow locks the submission. Returned work must follow the explicit resubmission rules.
- Show submission status, teacher feedback and grade. Private attachments must be served through authorized, short-lived signed URLs.
- Upload failures must clean up orphaned objects; replacing an attachment must not delete the prior attachment until the new submission is committed.

## Textbooks and digital library

- Show only approved resources assigned to the student's active school section.
- Private PDFs must be accessed through authorized URLs; do not expose storage object paths as public access.
- Empty, unavailable and loading states must be clear.

## School quizzes

- Show only quizzes approved by authorized academic leadership for the student's active section.
- Verify the complete student journey from approved quiz discovery to a secure quiz attempt, submission and result visibility. The current School Student screen renders an approved-quiz catalogue but does not currently expose a launch action; confirm the intended launch contract before wiring it to an existing quiz route.
- Student-facing question delivery must not expose answer keys before submission.

## Announcements and communication

- Show only published announcements whose audience matches the student's school, grade, section or student audience.
- Conversation lists and message reads must be participant-scoped by RLS. Students may start direct conversations only with teachers assigned to their active section or their School Manager, returned by a trusted RPC that validates the exact active student membership.
- A student can send messages only as their own active membership and only to participants authorized by the conversation contract. A School Manager can reply only when explicitly included in that direct conversation.
- Message reads, incoming-message realtime updates, notifications and school changes must not reveal another student's conversations.

## Responsive and operational quality

- Exercise desktop, tablet and mobile navigation and all student workspaces.
- Verify loading, retry, empty, error and long-history states.
- Paginate histories and lists whose size can grow; report whether a view is showing recent or all records.
- Avoid stale async responses overwriting the active student's data after a school or membership switch.
- Preserve accessibility: labelled controls, keyboard navigation, focus visibility and readable mobile layouts.

## CI acceptance coverage

Use only isolated local Supabase CI identities and fixtures. Never use the production Supabase project for student QA.

1. Student can open the School Student Portal with an unpaid school invoice.
2. All student workspaces render on desktop, tablet and mobile.
3. Student sees only published results and approved behavior reports.
4. Student sees only approved section homework, library resources, quizzes and audience-matched announcements.
5. Homework submission and private attachment access are bound to the student's own membership.
6. Student cannot read another school's student membership or records.
7. Student cannot enter Parent, Finance, Teacher, Manager or Admin portals.
8. Conversation access is participant-scoped and student identity cannot be spoofed.
9. Long attendance, results, homework, announcements and conversation histories are not silently truncated.
10. Switching or revoking a membership cannot leave prior-school data visible.
11. Unpaid fees do not affect school portal or individual learning access.

## Initial audit observations (main branch)

- The portal already has Overview, My Results, Homework, Attendance, Behavior, Textbooks & Library, School Quizzes, Announcements and Messages.
- The signed-in portal smoke test only verifies that the student portal opens; no dedicated School Student responsive/workflow E2E suite existed at the time of this contract.
- Attendance is explicitly limited to 300 records and announcements to 100. Results, behavior, homework, submissions, books, quizzes and conversations are fetched without explicit pagination; Supabase response limits can therefore hide older rows.
- The School Quizzes view currently renders approved quiz metadata but has no launch/attempt action. The secure launch route and answer-key contract must be confirmed before implementing that interaction.
- The school student portal loads conversations by school ID and relies on RLS for participant scoping. This must be covered with direct authenticated API tests, not inferred from the UI query.
- The legacy staff-contact RPC selected the most recently created active student membership instead of the membership selected in the portal, and omitted the `manager` membership role. The updated membership-specific RPC validates the exact student identity and includes the School Manager. The conversation workflow also permits a manager participant to reply only in a direct conversation where they are a participant.
- At audit start, the School Student page's async load had no request-generation guard. This PR adds a request-generation check and clears membership-scoped records/conversations when the active school or student membership changes, preventing an older response from overwriting the current workspace.
