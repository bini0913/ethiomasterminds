export type ImportedLessonBlock = Record<string, unknown> & { type: string };

export type ImportedLesson = {
  title: string;
  gradeLevel?: number;
  subject?: string;
  unitCode?: string;
  unitTitle?: string;
  topicTitle?: string;
  sequenceNumber: number;
  learningObjectives: string[];
  estimatedMinutes: number;
  sourceReference: string;
  blocks: ImportedLessonBlock[];
  fileName: string;
  packageImport: boolean;
};

const SUPPORTED_BLOCKS = new Set([
  "heading", "paragraph", "markdown", "example", "formula",
  "image", "callout", "question", "divider",
]);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_BLOCKS = 300;

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const stringValue = (value: unknown) => typeof value === "string" ? value.trim() : "";
const safeNumber = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && Number.isFinite(parsed) ? parsed : fallback;
};

function validateBlocks(value: unknown): ImportedLessonBlock[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_BLOCKS) {
    throw new Error("The lesson package must contain between 1 and 300 lesson blocks.");
  }

  return value.map((raw, index) => {
    const block = record(raw);
    const type = stringValue(block?.type);
    const fail = (message: string): never => {
      throw new Error(`Block ${index + 1}: ${message}`);
    };
    if (!block || !SUPPORTED_BLOCKS.has(type)) fail("this block type is not supported.");

    if (type === "heading" || type === "paragraph" || type === "callout") {
      if (!stringValue(block.text)) fail("add text before importing.");
    } else if (type === "markdown") {
      if (!stringValue(block.body)) fail("add Markdown content before importing.");
    } else if (type === "example") {
      const hasContent = ["problem", "reasoning", "solution", "answer", "text"]
        .some((key) => stringValue(block[key]));
      if (!hasContent) fail("add the worked example or its solution steps.");
    } else if (type === "formula") {
      if (!stringValue(block.text)) fail("add the formula.");
    } else if (type === "image") {
      const url = stringValue(block.url);
      try {
        const parsed = new URL(url);
        if (!["https:", "http:"].includes(parsed.protocol)) fail("image links must use HTTP or HTTPS.");
      } catch {
        fail("provide a valid image URL.");
      }
      if (!stringValue(block.alt)) fail("add an accessible image description.");
    } else if (type === "question") {
      const options = Array.isArray(block.options) ? block.options : [];
      if (!stringValue(block.prompt)) fail("add the question prompt.");
      if (options.length < 2 || options.length > 6) fail("provide between 2 and 6 answer options.");
      const ids = new Set<string>();
      for (const rawOption of options) {
        const option = record(rawOption);
        const id = stringValue(option?.id);
        if (!option || !id || !stringValue(option.text) || ids.has(id)) {
          fail("each answer option needs a unique ID and non-empty text.");
        }
        ids.add(id);
      }
      if (!ids.has(stringValue(block.answerKey))) fail("the correct answer must match one of the option IDs.");
    }

    return block as ImportedLessonBlock;
  });
}

export async function parseLessonImportFile(file: File): Promise<ImportedLesson> {
  const fileName = file.name || "lesson";
  const extension = fileName.split(".").pop()?.toLowerCase() || "";
  if (!["json", "md", "markdown", "txt"].includes(extension)) {
    throw new Error("Use a Master Minds lesson package (.json), Markdown (.md), or text (.txt) file. PDF and Word files are not supported for automatic import yet.");
  }
  if (!file.size || file.size > MAX_FILE_BYTES) {
    throw new Error("Choose a non-empty lesson file no larger than 5 MB.");
  }

  const sourceText = await file.text();
  if (!sourceText.trim()) throw new Error("This file is empty.");

  if (extension !== "json") {
    const title = fileName.replace(/\.(markdown|md|txt)$/i, "").replace(/[_-]+/g, " ").trim();
    return {
      title: title || "Imported lesson",
      sequenceNumber: 1,
      learningObjectives: [],
      estimatedMinutes: 30,
      sourceReference: "",
      blocks: [{ type: "markdown", body: sourceText.trim() }],
      fileName,
      packageImport: false,
    };
  }

  let parsed: Record<string, unknown>;
  try {
    const decoded: unknown = JSON.parse(sourceText);
    const root = record(decoded);
    if (!root) throw new Error("The JSON root must be an object.");
    parsed = root;
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : "The lesson package is not valid JSON.");
  }

  if (parsed.format !== "master-minds-lesson" || parsed.version !== 1) {
    throw new Error("This JSON file is not a supported Master Minds lesson package (format master-minds-lesson, version 1).");
  }

  const metadata = record(parsed.metadata);
  const content = record(parsed.content);
  if (!metadata || !content || content.schemaVersion !== 2 || content.format !== "blocks") {
    throw new Error("The package needs metadata and schemaVersion 2 block content.");
  }

  const title = stringValue(metadata.lessonTitle) || stringValue(metadata.title);
  if (!title) throw new Error("Add metadata.lessonTitle to the package.");
  const gradeLevel = safeNumber(metadata.gradeLevel, 0);
  if (metadata.gradeLevel !== undefined && ![9, 10, 11, 12].includes(gradeLevel)) {
    throw new Error("gradeLevel must be 9, 10, 11, or 12.");
  }
  const estimatedMinutes = safeNumber(metadata.estimatedMinutes, 30);
  if (estimatedMinutes < 1 || estimatedMinutes > 240) {
    throw new Error("estimatedMinutes must be between 1 and 240.");
  }
  const sequenceNumber = safeNumber(metadata.sequenceNumber, 1);
  if (sequenceNumber < 1) throw new Error("sequenceNumber must be 1 or greater.");

  const rawObjectives = Array.isArray(metadata.learningObjectives) ? metadata.learningObjectives : [];
  if (!rawObjectives.every((item) => typeof item === "string")) {
    throw new Error("learningObjectives must be an array of text items.");
  }

  return {
    title,
    gradeLevel: gradeLevel || undefined,
    subject: stringValue(metadata.subject) || undefined,
    unitCode: stringValue(metadata.unitCode) || undefined,
    unitTitle: stringValue(metadata.unitTitle) || undefined,
    topicTitle: stringValue(metadata.topicTitle) || undefined,
    sequenceNumber,
    learningObjectives: rawObjectives.map((item) => item.trim()).filter(Boolean),
    estimatedMinutes,
    sourceReference: stringValue(metadata.sourceReference),
    blocks: validateBlocks(content.blocks),
    fileName,
    packageImport: true,
  };
}
