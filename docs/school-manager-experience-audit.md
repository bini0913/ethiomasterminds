# School Manager experience upgrade — audit baseline

This document records the scope and validation boundaries for the Manager experience refresh. It is an implementation and test inventory, not a claim that every production workflow has been manually accepted.

## Navigation and route inventory

The Manager sidebar is grouped into six areas. Each visible destination has one navigation ID and one route in `SchoolManagerPortal.tsx`.

| Group | Destination | Route | Existing workflow |
|---|---|---|---|
| Command center | Overview | `overview` (default) | Live enrollment/staff summary, follow-up queue, school setup checklist, shortcuts |
| People & school | Student Directory | `students` | Search, lifecycle, placement, unified student profile |
| People & school | People & Accounts | `accounts` | School account provisioning and account linking |
| People & school | Staff Directory | `staff` | Searchable school staff directory |
| People & school | Teacher Assignments | `assignments` | Section and subject assignments, teacher-submitted assignment recommendation review |
| People & school | Leadership Team | `leadership` | Appointments, division mappings, teams, permissions and audit |
| Academic management | School Structure | `structure` | Academic years, terms, sections, subjects |
| Academic management | Academic Management | `academics` | Assessment, marks, results, homework and learning oversight |
| Academic management | Curriculum & Support | `curriculum` | Curriculum units, teaching progress and support plans |
| Academic management | Grading & Policies | `grading` | Grading policy, categories, scales and rank scope |
| Daily operations | Attendance | `attendance` | Attendance session and exception oversight |
| Daily operations | Timetable & Calendar | `timetable` | Weekly timetable and school calendar |
| Daily operations | Parent Communication | `communications` | Announcements, parent notifications, link coverage and messaging metadata |
| Daily operations | Staff & Student Support | `staff-support` | Staff tasks, accountability, student support and Manager escalations |
| Daily operations | Content Governance | `content-governance` | School content review oversight and review history |
| Finance & insights | Fees & Finance | `finance` | Fee structures, invoices, payments and follow-ups |
| Finance & insights | Reports & Analytics | `reports` | Enrollment/staff charts, currency-separated balances and drill-down |
| Administration | Accountability & Improvement | `audit` | School-wide audit, operational follow-ups and academic improvement plan oversight |
| Administration | Manager Settings | `settings` | School policy settings; network-managed identity stays read-only |

The old standalone task, evaluation, request, and discipline renderer routes were removed from the Manager page. Their supported actions are consolidated in Staff & Student Support. Manager-submitted staff change requests and staff disciplinary recommendations are available under the dedicated Manager escalations tab; monitoring remains in Staff accountability. The Manager can submit requests for review but cannot approve network-level changes or directly apply staff discipline.

## Student profile data contract

The profile is a read-only aggregation of school-scoped records, all filtered by both `school_id` and the selected student membership ID:

- Membership/profile identity and assigned school student number.
- Published `school_term_results`; all published results remain visible, while academic rank is displayed only when `published_at` and `rank_position` exist.
- `school_student_marks` joined to school assessment metadata.
- `school_attendance_records` and matching session dates.
- `school_homework_submissions` status, recorded grade and feedback; submission text and attachment paths are not exposed.
- `school_student_invoices` with balances grouped by original currency.
- `school_record_events` enrollment and placement history.

No rank is inferred from XP, a profile-wide rank field, or unpublished term results. Missing records are displayed as empty states, not as zero scores or failures.

## Validation coverage

- Existing signed-in portal E2E scenarios cover the Manager Part 1, academic oversight, curriculum, attendance, timetable/calendar, parent communications, staff/student support, and content governance workspaces.
- This change adds desktop, tablet and mobile E2E coverage for the command center, grouped navigation, report drill-down entry points, searching the CI student fixture, and opening/closing the student profile.
- A contract script verifies unique visible navigation IDs, route coverage, school-scoped student queries, published-rank gating, and the absence of private homework response/attachment fields from the profile summary.
- No production schema migration, production data write, or manual deployment is part of this change.

## Acceptance still required

CI and the isolated local Supabase fixtures cannot prove every production Manager permission and data state. Final acceptance still needs separate Manager, appointed-leader, teacher and student sessions; real populated records; denied unauthorized writes; and responsive manual checks. Empty production data must remain an honest empty state.


## Part 4.1 — Finance Stage 3

The School Manager Fees & Finance workspace includes read-only accountability and revenue-plan oversight sourced from the existing school finance ledger:

- Fee structures are compared with invoices actually issued, confirmed collections reflected on invoices, and remaining balances. Each fee structure retains its own currency; no unlike currencies are summed.
- The Manager can inspect the latest payment receipts, recording staff label, method, received time, status, and reversal reason. This is read-only; recording and reversing payments remain Finance-role operations.
- The Manager can search the school-scoped finance audit history for fee-structure changes, invoice creation, payment recording, and payment updates/reversals. Actor names are resolved from available school profiles.
- Payment and audit ledgers load in bounded 500-row pages; the visible accountability panels show the latest 100 rows and state the loaded record count.
- This is fee-revenue oversight, not a general expense budget. The existing school finance schema does not provide an expense budget ledger, so no expenditure totals or forecast are fabricated.
- No new schema or production database writes are introduced. Existing row-level security on the payment and finance audit tables remains authoritative.

CI acceptance covers the Manager finance workspace at desktop, tablet, and mobile viewports. Production acceptance still requires real Finance and Manager accounts with populated payment and audit records, including a reversed payment, plus a check that Manager payment mutations remain denied.


## Part 4.2 — Reports, Analytics & Decision Support

The Reports & Analytics workspace now provides a consolidated, read-only school decision view:

- Enrollment by grade from active school student memberships, with chart-to-roster drill-down.
- Academic performance by grade using only published `school_term_results` rows with a publication timestamp; unpublished or missing scores are excluded.
- Attendance distribution from school-scoped attendance sessions and records. Unmarked students are not silently counted as absences.
- Active staff composition by school role.
- Outstanding invoice balances grouped by original currency; unlike currencies are never summed.
- Academic year and grade filters for academic and attendance reporting; term filtering applies to published academic results. Enrollment and staff remain explicitly labeled current active-membership snapshots.
- Result and attendance sources load in bounded 500-row pages. Source errors are surfaced rather than presenting incomplete results as complete.
- All report views are read-only and retain school-scoped RLS. Existing Finance, academic approval, attendance correction, and network-level permissions are unchanged.


## Part 4.3 — Accountability, Audit & School Improvement

The former School Audit destination is upgraded into a consolidated accountability workspace:

- Existing school staff follow-up tasks are surfaced as a school improvement register, including assignee, priority, status and due date. Task assignment and status changes continue through the existing Staff & Student Support workflow.
- Existing academic intervention plans are summarized by subject, student, grade, status and target date. Sensitive concern and action-plan text is not exposed in the school-wide overview; detailed plan management remains in Curriculum & Support.
- A searchable, filterable audit timeline combines existing school record, structure, leadership appointment/action, finance, timetable/calendar, curriculum unit/delivery, and academic intervention event streams.
- Each audit source remains school-scoped and read-only. The UI labels partial source failures and does not claim a complete export when any source is unavailable.
- No new schema or write workflow is introduced. Existing RLS, immutable audit records, Finance role authority, leadership permissions, and guarded academic workflows remain authoritative.

## Part 4.4 — Final Integration & QA

- The accountability destination is included in the existing unique-navigation/route contract.
- Desktop, tablet and mobile E2E coverage verifies the command center can navigate into the accountability workspace, read the action summaries and audit controls, and navigate to the existing task and curriculum workflows.
- The experience contract verifies that every audit/intervention query is school-scoped, the workspace is read-only, sensitive academic plan details are not exposed in the overview, and partial audit-source failures are disclosed.
- The complete signed-in portal CI job continues to run all School Manager Part 1–3 and experience contracts, clean local Supabase migration/reset and seeded-role E2E suites. Android APK and Windows EXE checks run through their existing PR workflows.
- CI validates isolated fixtures, not production acceptance. Final production sign-off still requires real Manager, appointed-leader, teacher, Finance and student sessions, populated school records, denied unauthorized mutations, and manual responsive checks. No production migration, data write or deployment is included here.
