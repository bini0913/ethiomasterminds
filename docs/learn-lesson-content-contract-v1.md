# Learn lesson content contract — schema version 1

The Content Studio stores each lesson body in `learn_lessons.content` as JSON:

```json
{
  "schemaVersion": 1,
  "format": "markdown",
  "body": "## Introduction\n\nExplain the central idea...\n\n## Worked example\n\nShow the reasoning step by step..."
}
```

## Authoring rules

- The body must be grounded in the unit's verified textbook/source references.
- Use clear headings to separate the introduction, explanation, worked examples, practice guidance and summary.
- Explain terminology before relying on it.
- Show reasoning in worked examples; do not publish answer-only material as a lesson.
- Keep supplementary teacher notes or AI-generated suggestions outside the official lesson body until reviewed.
- Use Markdown only. Do not embed raw HTML, scripts or executable content.
- Lesson objectives and source references are stored in their dedicated columns, not duplicated as hidden metadata inside the body.

## Publishing and revisions

- Draft edits are stored in the working curriculum tables.
- A teacher who did not author the content must review the exact current version.
- Administrators verify unit sources and control approval/publication.
- Publishing writes an immutable snapshot. Student-facing Learn reads only the latest published snapshot.
- Editing a published item starts a new draft; students continue to see the last published snapshot until the new version is approved and published.
- Archiving writes an archive snapshot, removing that item from the student-facing published views without deleting its history.

Schema version 1 is intentionally simple so the lesson player can render it consistently. A later schema version may add typed blocks, interactive examples and media references through an explicit migration.
