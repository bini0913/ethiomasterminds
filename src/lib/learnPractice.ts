/** Local-only practice evaluation; never used for saved scores, XP or mastery. */
export type PracticeBlock = Record<string, unknown> & { type: string };
export const normalizePracticeAnswer = (value: unknown) => typeof value === "string" || typeof value === "number" || typeof value === "boolean"
  ? String(value).normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase() : "";

export function acceptedAnswers(block: PracticeBlock): string[] {
  const values = Array.isArray(block.answers) ? block.answers : [block.answer];
  return values.map(normalizePracticeAnswer).filter(Boolean);
}

export function practicePairs(block: PracticeBlock): { left: string; right: string }[] {
  if (!Array.isArray(block.pairs)) return [];
  return block.pairs.filter((pair): pair is { left: string; right: string } => Boolean(pair)
    && typeof pair === "object" && typeof pair.left === "string" && typeof pair.right === "string"
    && Boolean(pair.left.trim()) && Boolean(pair.right.trim()));
}

export function isPracticeReady(block: PracticeBlock, value: string, pairs: Record<number, string>): boolean {
  if (block.type === "matching") {
    const items = practicePairs(block);
    return items.length > 0 && items.every((_, index) => Boolean(pairs[index]?.trim()));
  }
  return Boolean(normalizePracticeAnswer(value));
}

export function checkPracticeAnswer(block: PracticeBlock, value: string, pairs: Record<number, string>): boolean {
  if (!isPracticeReady(block, value, pairs)) return false;
  if (block.type === "matching") return practicePairs(block).every((pair, index) => pairs[index] === pair.right);
  return acceptedAnswers(block).includes(normalizePracticeAnswer(value));
}

/** Author feedback only. Server validation and publication rules remain authoritative. */
export function blockWarnings(block: PracticeBlock): string[] {
  const warnings: string[] = [];
  const required = (key: string, label: string) => {
    if (typeof block[key] !== "string" || !String(block[key]).trim()) warnings.push(`${label} is required.`);
  };
  if (["heading", "paragraph", "formula", "callout"].includes(block.type)) required("text", "Content");
  if (block.type === "markdown") required("body", "Text");
  if (block.type === "example" && !["text", "problem", "reasoning", "solution", "answer"].some(key => typeof block[key] === "string" && String(block[key]).trim())) warnings.push("Add the worked example.");
  if (block.type === "image") {
    required("alt", "Image description");
    try { if (!["http:", "https:"].includes(new URL(String(block.url)).protocol)) throw new Error(); }
    catch { warnings.push("Use a valid HTTP or HTTPS image link."); }
  }
  if (block.type === "question") {
    required("prompt", "Question");
    const options = Array.isArray(block.options) ? block.options : [];
    if (options.length < 2 || options.length > 4) warnings.push("Provide two to four options.");
    if (options.some(option => !option || typeof option.text !== "string" || !option.text.trim())) warnings.push("Every option needs answer text.");
    if (!options.some(option => option?.id === block.answerKey)) warnings.push("Select a correct answer.");
    required("explanation", "Answer explanation");
  }
  return warnings;
}