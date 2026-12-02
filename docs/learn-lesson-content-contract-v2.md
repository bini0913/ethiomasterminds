# Learn lesson content contract — schema version 2

Lessons are authored as typed JSON blocks in `learn_lessons.content`, then copied into immutable publication snapshots.

```json
{
  "schemaVersion": 2,
  "format": "blocks",
  "blocks": [
    { "type": "heading", "text": "Introduction" },
    { "type": "paragraph", "text": "Explain the central idea." },
    { "type": "example", "title": "Worked example", "text": "Show each reasoning step." },
    { "type": "formula", "text": "a² + b² = c²", "description": "Pythagorean theorem" },
    { "type": "image", "url": "https://example.org/diagram.png", "alt": "A labelled diagram" },
    { "type": "callout", "text": "Remember this key idea." },
    { "type": "question", "prompt": "Which statement is correct?", "options": [{"id":"A","text":"Option A"},{"id":"B","text":"Option B"}], "answerKey": "A", "hint": "Recall the definition.", "explanation": "Option A is correct because..." }
  ]
}
```

Supported block types: heading, paragraph, markdown, example, formula, image, callout, divider, question. Markdown is rendered without raw HTML. All other fields render as text. Image blocks require an HTTP(S) URL and descriptive alt text.

Published lesson views expose question prompts and options but strip answer keys and explanations. Authenticated database functions validate answers and return explanations only after submission. Student progress is stored separately from curriculum content; completion is not mastery. Ordinary lesson answers and Boss Challenge answers are recorded with separate attempt contexts. Both can contribute to topic mastery evidence, but only answers submitted through the dedicated Boss Challenge RPC count toward Boss Challenge completion. The challenge RPC re-checks that every current published lesson in the topic is complete before accepting an answer.

Legacy schema version 1 Markdown lessons remain readable. When editing a legacy lesson, Content Studio converts the existing Markdown body into a version 2 markdown block. Content must remain grounded in verified source references and pass independent teacher review before publication.
