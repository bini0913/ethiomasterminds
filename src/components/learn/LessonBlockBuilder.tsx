import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Braces, Heading2, Image as ImageIcon, Lightbulb, ListChecks, Minus, NotebookPen, Pilcrow, Plus, Sigma, Trash2, FileCode2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { blockWarnings } from "@/lib/learnPractice";

type Block = Record<string, any> & { type: string };
type Props = { value: string; onChange: (next: string) => void };

const BLOCK_TYPES: Array<{ type: string; label: string; icon: typeof Pilcrow; make: () => Block }> = [
  { type: "heading", label: "Heading", icon: Heading2, make: () => ({ type: "heading", text: "" }) },
  { type: "paragraph", label: "Text", icon: Pilcrow, make: () => ({ type: "paragraph", text: "" }) },
  { type: "markdown", label: "Rich text", icon: FileCode2, make: () => ({ type: "markdown", body: "" }) },
  { type: "example", label: "Worked example", icon: NotebookPen, make: () => ({ type: "example", title: "Worked example", problem: "", reasoning: "", solution: "", answer: "" }) },
  { type: "formula", label: "Formula", icon: Sigma, make: () => ({ type: "formula", text: "", description: "" }) },
  { type: "callout", label: "Key note", icon: Lightbulb, make: () => ({ type: "callout", text: "" }) },
  { type: "image", label: "Image", icon: ImageIcon, make: () => ({ type: "image", url: "", alt: "", caption: "" }) },
  { type: "question", label: "Question", icon: ListChecks, make: () => ({ type: "question", prompt: "", options: [{ id: "A", text: "" }, { id: "B", text: "" }], answerKey: "A", hint: "", explanation: "" }) },
  { type: "divider", label: "Divider", icon: Minus, make: () => ({ type: "divider" }) },
];
const LETTERS = ["A", "B", "C", "D", "E", "F"];
const meta = (type: string) => BLOCK_TYPES.find((item) => item.type === type);

const SUPPORTED_BLOCK_TYPES = new Set(BLOCK_TYPES.map((item) => item.type));

function isBlock(value: unknown): value is Block {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.type !== "string" || !SUPPORTED_BLOCK_TYPES.has(candidate.type)) return false;
  if (candidate.type === "question") {
    if (!Array.isArray(candidate.options) || candidate.options.length < 2) return false;
    if (!candidate.options.every((option) =>
      Boolean(option) &&
      typeof option === "object" &&
      typeof (option as Record<string, unknown>).id === "string" &&
      typeof (option as Record<string, unknown>).text === "string"
    )) return false;
    return typeof candidate.prompt === "string" &&
      typeof candidate.answerKey === "string" &&
      candidate.options.some((option) =>
        (option as Record<string, unknown>).id === candidate.answerKey
      );
  }
  return true;
}

function parse(value: string): Block[] | null {
  try {
    const parsed: unknown = JSON.parse(value || "{}");
    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { blocks?: unknown }).blocks)) return null;
    const blocks = (parsed as { blocks: unknown[] }).blocks;
    if (!blocks.every(isBlock)) return null;
    return blocks as Block[];
  } catch { return null; }
}

/** Visual editor for schema v2 lesson blocks. It reads and writes the same `{ blocks: [...] }` JSON the Studio already saves. */
export default function LessonBlockBuilder({ value, onChange }: Props) {
  const blocks = useMemo(() => parse(value), [value]);
  const [rawMode, setRawMode] = useState(false);
  const write = (next: Block[]) => onChange(JSON.stringify({ blocks: next }, null, 2));
  const update = (index: number, patch: Partial<Block>) => blocks && write(blocks.map((block, i) => (i === index ? { ...block, ...patch } : block)));
  const move = (index: number, dir: -1 | 1) => {
    if (!blocks) return; const target = index + dir; if (target < 0 || target >= blocks.length) return;
    const next = blocks.slice(); [next[index], next[target]] = [next[target], next[index]]; write(next);
  };
  const remove = (index: number) => blocks && write(blocks.filter((_, i) => i !== index));
  const add = (type: string) => { const make = meta(type)?.make; if (make) write([...(blocks || []), make()]); };

  if (rawMode || !blocks) {
    return <div className="space-y-2">
      <div className="flex items-center justify-between gap-2"><Label>Lesson blocks (JSON)</Label>{blocks && <Button type="button" size="sm" variant="ghost" onClick={() => setRawMode(false)}><ListChecks />Visual editor</Button>}</div>
      {!blocks && <p className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">The JSON must contain a blocks array with supported block objects and valid question options. Fix it to return to the visual editor.</p>}
      <Textarea className="min-h-80 font-mono text-xs" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Lesson blocks JSON" />
    </div>;
  }

  return <div className="learn-block-builder min-w-0 space-y-4">
    <div className="flex items-center justify-between gap-2">
      <div><Label>Lesson content</Label><p className="text-xs text-muted-foreground">{blocks.length} block{blocks.length === 1 ? "" : "s"} · {blocks.filter((b) => b.type === "question").length} question{blocks.filter((b) => b.type === "question").length === 1 ? "" : "s"}</p></div>
      <Button type="button" size="sm" variant="ghost" onClick={() => setRawMode(true)}><Braces />JSON</Button>
    </div>
    {blocks.length === 0 && <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">Start the lesson by adding a heading or a short explanation below.</p>}
    <ol className="space-y-3">
      {blocks.map((block, index) => {
        const info = meta(block.type); const Icon = info?.icon || FileCode2;
        return <li key={index} className="rounded-lg border border-border bg-card p-3 sm:p-4">
          <div className="learn-block-toolbar mb-3 flex flex-wrap items-center gap-2 border-b border-border pb-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" aria-hidden="true" /></span>
            <p className="min-w-0 flex-1 text-sm font-semibold">{index + 1}. {info?.label || block.type}</p>
            <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" title="Move block up" aria-label="Move block up" disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp /></Button>
            <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" title="Move block down" aria-label="Move block down" disabled={index === blocks.length - 1} onClick={() => move(index, 1)}><ArrowDown /></Button>
            <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0 text-destructive" title="Delete block" aria-label="Delete block" onClick={() => remove(index)}><Trash2 /></Button>
          </div>
          <BlockFields block={block} onPatch={(patch) => update(index, patch)} />
          {blockWarnings(block).length > 0 && <ul aria-label={`Block ${index + 1} needs attention`} className="mt-3 space-y-1 border-l-2 border-warning pl-3 text-xs text-muted-foreground">{blockWarnings(block).map(warning => <li key={warning}>{warning}</li>)}</ul>}
        </li>;
      })}
    </ol>
    <div className="rounded-xl border border-dashed border-border p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Plus className="h-3.5 w-3.5" />Add a block</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{BLOCK_TYPES.map((item) => <Button key={item.type} type="button" size="sm" variant="outline" className="h-auto min-h-11 justify-start whitespace-normal py-2 text-left" onClick={() => add(item.type)}><item.icon />{item.label}</Button>)}</div>
    </div>
  </div>;
}

function BlockFields({ block, onPatch }: { block: Block; onPatch: (patch: Partial<Block>) => void }) {
  const groupId = useId();
  const text = (key: string, label: string, multi = false, placeholder = "") => {
    const fieldId = `${groupId}-${key}`;
    return <div className="space-y-1">
      <Label htmlFor={fieldId} className="text-xs text-muted-foreground">{label}</Label>
      {multi ? <Textarea id={fieldId} className="min-h-20 text-sm" value={String(block[key] ?? "")} placeholder={placeholder} onChange={(e) => onPatch({ [key]: e.target.value })} />
        : <Input id={fieldId} value={String(block[key] ?? "")} placeholder={placeholder} onChange={(e) => onPatch({ [key]: e.target.value })} />}
    </div>;
  };
  switch (block.type) {
    case "heading": return text("text", "Heading text");
    case "paragraph": case "callout": return text("text", block.type === "callout" ? "Note text" : "Text", true);
    case "markdown": return text("body", "Rich text (Markdown)", true);
    case "example": return <div className="space-y-2">{text("title", "Title")}{text("problem", "Problem", true)}{text("reasoning", "Reasoning", true)}{text("solution", "Solution", true)}{text("answer", "Final answer")}{block.text !== undefined && text("text", "Additional steps (Markdown supported)", true)}</div>;
    case "formula": return <div className="space-y-2">{text("text", "Formula", false, "a² + b² = c²")}{text("description", "What it means")}</div>;
    case "image": return <div className="space-y-2">{text("url", "Image link (https)")}{text("alt", "Description for screen readers")}{text("caption", "Caption")}</div>;
    case "divider": return <p className="text-xs text-muted-foreground">Adds a visual break between sections.</p>;
    case "question": {
      const options: Array<{ id: string; text: string }> = Array.isArray(block.options) ? block.options : [];
      const setOptions = (next: Array<{ id: string; text: string }>) => {
        const relabelled = next.map((option, i) => ({ ...option, id: LETTERS[i] }));
        const selectedIndex = next.findIndex((option) => option.id === block.answerKey);
        onPatch({ options: relabelled, answerKey: relabelled[Math.min(Math.max(selectedIndex, 0), relabelled.length - 1)]?.id || "A" });
      };
      return <div className="space-y-2">
        {text("prompt", "Question", true)}
        <fieldset className="space-y-2">
          <legend className="text-xs text-muted-foreground">Answer options — select the correct one</legend>
          {options.map((option, i) => <div key={i} className="flex items-center gap-2">
            <label className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border"><input type="radio" className="h-5 w-5 accent-primary" name={`answer-${groupId}`} aria-label={`Mark option ${LETTERS[i]} correct`} checked={block.answerKey === option.id} onChange={() => onPatch({ answerKey: option.id })} /><span className="sr-only">Correct answer {LETTERS[i]}</span></label>
            <span className="hidden h-7 w-7 shrink-0 sm:grid place-items-center rounded-full border border-border text-xs font-bold">{LETTERS[i]}</span>
            <Input value={option.text} onChange={(e) => setOptions(options.map((o, j) => (j === i ? { ...o, text: e.target.value } : o)))} aria-label={`Option ${LETTERS[i]}`} />
            <Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" aria-label={`Remove option ${LETTERS[i]}`} disabled={options.length <= 2} onClick={() => setOptions(options.filter((_, j) => j !== i))}><Trash2 /></Button>
          </div>)}
          {options.length < 4 && <Button type="button" size="sm" variant="ghost" onClick={() => setOptions([...options, { id: LETTERS[options.length], text: "" }])}><Plus />Add option</Button>}
        </fieldset>
        {text("hint", "Hint (optional)")}
        {text("explanation", "Explanation shown after answering", true)}
      </div>;
    }
    default: return <p className="text-xs text-muted-foreground">This block type can be edited in JSON mode.</p>;
  }
}
