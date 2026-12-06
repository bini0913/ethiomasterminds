import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Lightbulb, ListChecks, Sigma } from "lucide-react";
import LearnExercisePreview, { PREVIEW_EXERCISE_TYPES } from "./LearnExercisePreview";

const md = (v: unknown) => <div className="learn-prose prose dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(v || "")}</ReactMarkdown></div>;
const EXAMPLE_PARTS = [["problem", "Problem"], ["reasoning", "Reasoning"], ["solution", "Solution"]] as const;

export type LessonBlock = Record<string, any> & { type: string };

/** Shared read-only presentation for the student player and author preview. */
export default function LessonReadingBlock({ block }: { block: LessonBlock }) {
  if (block.type === "heading") return <h2 className="text-2xl font-extrabold leading-snug sm:text-3xl">{block.text}</h2>;
  if (block.type === "paragraph") return <p className="max-w-[68ch] whitespace-pre-wrap text-base leading-7 sm:text-lg sm:leading-8">{block.text}</p>;
  if (block.type === "markdown") return <div className="learn-prose prose dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.body || "")}</ReactMarkdown></div>;
  if (block.type === "example") {
    const structured = EXAMPLE_PARTS.some(([k]) => block[k]) || block.answer;
    return <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-6"><p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-primary"><ListChecks className="h-4 w-4 shrink-0" />{block.title || "Worked example"}</p>
      {structured ? <ol className="space-y-4">{EXAMPLE_PARTS.filter(([k]) => block[k]).map(([k, label], i) => <li key={k} className="grid grid-cols-[2rem_1fr] gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span><div className="min-w-0"><p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>{md(block[k])}</div></li>)}
        {block.answer && <li className="rounded-lg border-2 border-success/40 bg-success/10 p-3"><p className="text-xs font-bold uppercase text-success">Final answer</p><p className="mt-1 font-semibold">{block.answer}</p></li>}</ol> : md(block.text)}
    </div>;
  }
  if (PREVIEW_EXERCISE_TYPES.includes(block.type)) return <LearnExercisePreview block={block} />;
  if (block.type === "formula") return <figure className="learn-formula min-w-0 rounded-lg border border-border bg-muted/50 p-4 sm:p-6"><figcaption className="flex items-center gap-2 text-xs font-bold uppercase text-muted-foreground"><Sigma className="h-4 w-4" />Formula</figcaption><p className="mt-3 overflow-x-auto py-2 text-center font-serif text-2xl sm:text-3xl">{block.text}</p>{block.description && <p className="mt-3 border-t border-border pt-3 text-center text-sm text-muted-foreground">{block.description}</p>}</figure>;
  if (block.type === "callout") return <aside className="flex gap-3 rounded-lg border-l-4 border-warning bg-warning/10 p-4 text-base leading-7"><Lightbulb className="mt-1 h-5 w-5 shrink-0 text-warning" /><div className="min-w-0"><p className="text-xs font-bold uppercase">Key idea</p><p className="mt-1 whitespace-pre-wrap">{block.text}</p></div></aside>;
  if (block.type === "image") return <figure className="space-y-2">{block.url ? <img src={String(block.url)} alt={String(block.alt || "")} className="mx-auto max-h-96 max-w-full rounded-lg border border-border object-contain" /> : <p className="text-sm text-muted-foreground">Image not added yet.</p>}{block.caption && <figcaption className="text-center text-sm text-muted-foreground">{block.caption}</figcaption>}</figure>;
  if (block.type === "divider") return <hr className="border-border" />;
  return <p className="text-sm text-muted-foreground">This lesson block is not supported yet.</p>;
}