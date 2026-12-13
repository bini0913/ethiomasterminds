# Master Minds lesson import package

Content Studio can import a prepared lesson into a teacher-owned draft. The imported material is still reviewed in the normal workflow: the teacher checks the topic, learning objectives, source reference and student preview, saves the draft, and submits it to Admin. Admin reviews the submitted version, approves or rejects it, and separately publishes approved lessons.

## Supported file types

- `.json`: complete Master Minds lesson package, including curriculum metadata and typed lesson blocks.
- `.md` / `.markdown`: imports the document as a rich-text lesson block.
- `.txt`: imports the text as a rich-text lesson block.

Files are limited to 5 MB. PDF and Word documents are not automatically parsed in this version; convert their lesson content to Markdown/text or use the JSON package format.

## Package format

Use UTF-8 JSON with this structure:

```json
{
  "format": "master-minds-lesson",
  "version": 1,
  "metadata": {
    "gradeLevel": 9,
    "subject": "Physics",
    "unitCode": "U1",
    "unitTitle": "Physical Quantities and Measurement",
    "topicTitle": "Physical quantities",
    "lessonTitle": "Introduction to Physical Quantities",
    "sequenceNumber": 1,
    "learningObjectives": [
      "Define physical quantities.",
      "Distinguish fundamental and derived quantities."
    ],
    "estimatedMinutes": 35,
    "sourceReference": "Grade 9 Physics, Unit 1, pages 1–8"
  },
  "content": {
    "schemaVersion": 2,
    "format": "blocks",
    "blocks": [
      { "type": "heading", "text": "Introduction" },
      { "type": "paragraph", "text": "A physical quantity is a property that can be measured and expressed with a number and a unit." },
      { "type": "formula", "text": "Q = n × u", "description": "Quantity = numerical value × unit" },
      {
        "type": "question",
        "prompt": "Which is a physical quantity?",
        "options": [
          { "id": "A", "text": "Beauty" },
          { "id": "B", "text": "Mass" },
          { "id": "C", "text": "Kindness" }
        ],
        "answerKey": "B",
        "hint": "Think of something that can be measured.",
        "explanation": "Mass can be measured and expressed with a numerical value and unit."
      }
    ]
  }
}
```

## Import checks

The importer checks the package format/version, required lesson title, grade level, time estimate, block types, question options and answer-key references. The grade, subject, unit and topic metadata are used to locate a matching topic in the existing curriculum. If there is no unique match, the teacher must select the correct parent topic manually. The importer never creates a new curriculum, unit or topic automatically.

The imported content opens in the normal Lesson Block Builder and student preview. The teacher must verify or complete all required fields before saving. The original file is parsed locally in the browser; it is not stored as a separate file in Supabase.
