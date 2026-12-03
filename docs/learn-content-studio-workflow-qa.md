# Learn Content Studio — Workflow QA Plan

## Audit scope

This checklist covers the full content lifecycle for curriculum, unit, topic and lesson records:

1. Create a draft.
2. Submit it for independent teacher review.
3. Record an approval, revision request or rejection.
4. Apply administrator approval and publication.
5. Create and publish a later revision without changing the currently published student snapshot.
6. Archive content and verify it disappears from the student-facing hierarchy while historical records remain.

## Verified from the current implementation

- The production Learn content tables are empty; this audit did not create or modify production content.
- RLS separates administrator curriculum management, teacher-authored drafts, teacher review, author feedback and administrator revision history.
- Database triggers enforce current-version reviews, prohibit self-review, require teacher approval before administrator approval/publication, validate parent hierarchy, and record revisions/publication snapshots.
- Structured lesson schema v2 is accepted by the current production submission validator, including supported block types and question answer-key validation.
- Published student content is read through curated publication views; raw publication snapshots are not directly readable by authenticated clients.
- Content Studio writes now use optimistic version matching for draft edits, status changes, source verification and revision creation. A stale/zero-row update is reported as a conflict instead of a success.

## Automated checks

- `npm run check:learn-content-studio` verifies the route, roles, content types, review and revision workflow, lesson schema, and stale-write safeguards.
- `supabase test db` runs pgTAP tests for publication snapshots, parent integrity, review revision cycles, and lesson progression.
- The Supabase schema workflow replays all migrations against a clean local database before running pgTAP.

## Automated role-lifecycle scenario

The transactional pgTAP scenario `learn_content_studio_role_lifecycle.test.sql` creates four isolated auth identities inside a rollback-only test transaction. It exercises curriculum/unit/topic publication gates, lesson authoring, self-review rejection, independent approval, role-boundary enforcement, student visibility, revision requests, preservation of the old published snapshot, republication and archival. It does not create users or content in production.

## Required staging/manual end-to-end run

Use dedicated non-production accounts only. Do not use real student accounts or production curriculum records as fixtures.

| Actor | Scenario | Expected result |
|---|---|---|
| Administrator | Create curriculum draft | Draft is visible to administrators only |
| Administrator | Submit curriculum for review | Teacher review queue shows the exact version |
| Author teacher | Attempt to review own item | Rejected by UI and database |
| Independent teacher | Approve current version | Review decision is recorded against that version |
| Administrator | Mark approved, then publish | Student published view receives an immutable snapshot |
| Teacher | Create unit/topic/lesson under permitted published parents | Parent and grade constraints are enforced |
| Teacher | Submit lesson containing schema v2 blocks | Valid blocks pass; malformed questions or unsupported blocks fail |
| Independent teacher | Request revision or reject | Item returns to editable draft; review note remains visible |
| Administrator | Create revision of published lesson | Existing student snapshot remains unchanged until republished |
| Administrator | Publish revised lesson | New snapshot becomes the student-facing version |
| Administrator | Archive curriculum/unit/topic/lesson | Archived item is hidden from the student hierarchy; history remains |
| Two authorized sessions | Save/update same version concurrently | Second stale write is rejected with a refresh message |
| Student | Attempt to read draft/review/revision records | No unpublished content is exposed |

## Release gate

Do not call the Content Studio fully end-to-end verified until the staging/manual scenarios above have been exercised with separate administrator, author-teacher, reviewer-teacher and student accounts on web and mobile layouts. CI and database contract tests are necessary but do not replace a real authenticated browser run.
