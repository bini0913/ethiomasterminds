# Learn Content Studio — Workflow QA Plan

## Audit scope

This checklist covers the full content lifecycle for curriculum, unit, topic and lesson records:

1. Create a draft.
2. For lessons, the teacher submits the draft to Admin; non-lesson curriculum structure retains its independent teacher-review path.
3. Admin previews each lesson and approves it or rejects it with written feedback.
4. Admin publishes an approved lesson for eligible students.
5. Create and publish a later revision without changing the currently published student snapshot.
6. Archive content and verify it disappears from the student-facing hierarchy while historical records remain.

## Verified from the current implementation

- The production Learn content tables are empty; this audit did not create or modify production content.
- RLS separates administrator lesson approval/publication, teacher-owned lesson drafts and submissions, non-lesson teacher review, author feedback and administrator revision history.
- Database triggers enforce current-version lesson decisions by Admin, reject teacher lesson-review attempts, return rejected lessons to editable drafts, retain independent teacher review for curricula/units/topics, validate parent hierarchy, and record revisions/publication snapshots.
- Structured lesson schema v2 is accepted by the current production submission validator, including supported block types and question answer-key validation.
- Published student content is read through curated publication views; raw publication snapshots are not directly readable by authenticated clients.
- Content Studio writes now use optimistic version matching for draft edits, status changes, source verification and revision creation. A stale/zero-row update is reported as a conflict instead of a success.

## Automated checks

- `npm run check:learn-content-studio` verifies the route, roles, content types, review and revision workflow, lesson schema, and stale-write safeguards.
- `supabase test db` runs pgTAP tests for publication snapshots, parent integrity, review revision cycles, and lesson progression.
- The Supabase schema workflow replays all migrations against a clean local database before running pgTAP.

## Automated role-lifecycle scenario

The transactional pgTAP scenario `learn_content_studio_role_lifecycle.test.sql` creates isolated admin, author-teacher, reviewer-teacher and student identities inside a rollback-only test transaction. It exercises curriculum/unit/topic teacher-review gates, teacher lesson authoring and submission, denial of teacher lesson approval, Admin approval/rejection, author feedback, student visibility, preservation of the old published snapshot, republication and archival. It does not create users or content in production.

## Published-view security boundary

The publication views intentionally use PostgreSQL's owner-privilege view behavior (`security_invoker = false`). This is a deliberate exception to the default preference for invoker-security views: the raw `learn_content_publications` table has RLS enabled, no client-facing SELECT policy, and no SELECT grants to `anon` or `authenticated`. Authenticated clients receive SELECT only on four curated projections.

The security contract is:

- Anonymous clients cannot read any published view.
- Authenticated clients cannot read raw publication snapshots or write them directly.
- Authenticated clients can read only the curated curriculum, unit, topic and lesson projections.
- The curriculum, unit and topic projections contain published catalogue metadata; the Learn client additionally selects the learner's curriculum and grade.
- The lesson projection enforces the signed-in learner's grade and curriculum in SQL through `auth.uid()` and the academic profile, and removes question answer keys and explanations before returning lesson content.
- The projections must not expose raw snapshot JSON or internal author/reviewer metadata.

This owner-privilege boundary is safe only while those projection and grant constraints remain true. The dedicated pgTAP contract `learn_publication_view_security.test.sql` protects the grants, view mode, lesson eligibility filter, answer-key stripping and projection shape. Any change to these views must update the contract and receive a security review. This is not a claim that the production release is approved; role-specific browser and staging checks remain required.

## Required staging/manual end-to-end run

Use dedicated non-production accounts only. Do not use real student accounts or production curriculum records as fixtures.

| Actor | Scenario | Expected result |
|---|---|---|
| Administrator | Create curriculum draft | Draft is visible to administrators only |
| Administrator | Submit curriculum for review | Teacher review queue shows the exact version |
| Author teacher | Attempt to review own item | Rejected by UI and database |
| Teacher author | Submit lesson | Lesson enters the Admin queue and becomes read-only to the author until Admin returns it |
| Teacher reviewer | Attempt to approve/reject a lesson | Denied by both UI and database; teacher review remains for curriculum, units and topics |
| Administrator | Preview and approve the current lesson version | Admin decision is recorded against the exact submitted version |
| Administrator | Reject a lesson with a required note | Lesson returns to the author's editable drafts with feedback |
| Administrator | Publish an approved lesson | Student published view receives an immutable snapshot |
| Teacher | Create unit/topic/lesson under permitted published parents | Parent and grade constraints are enforced |
| Teacher | Submit lesson containing schema v2 blocks | Valid blocks pass; malformed questions or unsupported blocks fail |
| Independent teacher | Request revision or reject | Item returns to editable draft; review note remains visible |
| Administrator | Create revision of published lesson | Existing student snapshot remains unchanged until republished |
| Administrator | Publish revised lesson | New snapshot becomes the student-facing version |
| Administrator | Archive curriculum/unit/topic/lesson | Archived item is hidden from the student hierarchy; history remains |
| Two authorized sessions | Save/update same version concurrently | Second stale write is rejected with a refresh message |
| Student | Attempt to read draft/review/revision records | No unpublished content is exposed |

## Release gate

Do not call the Content Studio fully end-to-end verified until the staging/manual scenarios above have been exercised with separate administrator, author-teacher, non-lesson reviewer-teacher and student accounts on web and mobile layouts. CI and database contract tests are necessary but do not replace a real authenticated browser run.
