import { useState } from "react";
import { CheckCircle2, XCircle, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LessonBlock } from "./LessonReadingBlock";
import { acceptedAnswers, checkPracticeAnswer, isPracticeReady, practicePairs } from "@/lib/learnPractice";

/**
 * Practice-only presentation for exercise types that have no saved scoring yet.
 * Answers are checked on this device and are NOT recorded as progress.
 */
export const PREVIEW_EXERCISE_TYPES = ["true_false", "fill_blank", "matching", "short_answer"];

function Banner() {
  return <p className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground"><FlaskConical className="h-3.5 w-3.5" />Practice only — not saved to your progress</p>;
}
function Feedback({ ok, explanation }: { ok: boolean; explanation?: string }) {
  return <div role="status" aria-live="polite" className={`flex gap-3 rounded-2xl border-2 p-4 ${ok ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"}`}>
    {ok ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : <XCircle className="h-6 w-6 shrink-0 text-destructive" />}
    <div><p className={`font-extrabold ${ok ? "text-success" : "text-destructive"}`}>{ok ? "Correct" : "Not quite"}</p>{explanation && <p className="mt-1 text-sm leading-6">{explanation}</p>}</div>
  </div>;
}

export default function LearnExercisePreview({ block }: { block: LessonBlock }) {
  return <PracticeExercise key={JSON.stringify(block)} block={block} />;
}

function PracticeExercise({ block }: { block: LessonBlock }) {
  const [value, setValue] = useState<string>("");
  const [pairs, setPairs] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const reset = () => { setValue(""); setPairs({}); setChecked(false); };

  let ok = false;
  let body: React.ReactNode = null;

  if (block.type === "true_false") {
    ok = checked && checkPracticeAnswer(block, value, pairs);
    body = <div role="radiogroup" aria-label="True or false" className="grid grid-cols-2 gap-3">
      {["true", "false"].map((v) => <Button key={v} variant="outline" role="radio" aria-checked={value === v} disabled={checked} onClick={() => setValue(v)}
        className={`h-16 rounded-2xl border-2 text-lg font-extrabold capitalize ${value === v ? "border-primary bg-primary/5" : ""}`}>{v}</Button>)}
    </div>;
  } else if (block.type === "fill_blank") {
    ok = checked && checkPracticeAnswer(block, value, pairs);
    const sentence = String(block.sentence || "");
    const separator = sentence.indexOf("___");
    const before = separator >= 0 ? sentence.slice(0, separator) : sentence;
    const after = separator >= 0 ? sentence.slice(separator + 3) : "";
    body = <p className="flex flex-wrap items-center gap-2 text-lg leading-9">
      <span>{before}</span>
      <Input aria-label="Missing word" value={value} disabled={checked} onChange={(e) => setValue(e.target.value)} className="h-11 w-40 rounded-xl border-2 text-center font-semibold" />
      <span>{after}</span>
    </p>;
  } else if (block.type === "short_answer") {
    ok = checked && checkPracticeAnswer(block, value, pairs);
    body = <Input aria-label="Your answer" value={value} disabled={checked} onChange={(e) => setValue(e.target.value)} placeholder="Type your answer" className="h-12 rounded-xl border-2" />;
  } else if (block.type === "matching") {
    const items = practicePairs(block);
    const rights = [...new Set(items.map((p) => p.right))].sort();
    ok = checked && checkPracticeAnswer(block, value, pairs);
    body = <div className="space-y-3">{items.map((p, i) => <label key={i} className="grid gap-2 rounded-2xl border-2 border-border p-3 sm:grid-cols-[1fr_1fr] sm:items-center">
      <span className="font-semibold">{p.left}</span>
      <select aria-label={`Match for ${p.left}`} disabled={checked} value={pairs[i] || ""} onChange={(e) => setPairs((c) => ({ ...c, [i]: e.target.value }))} className="h-11 rounded-xl border border-input bg-background px-3">
        <option value="">Choose…</option>{rights.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
    </label>)}</div>;
  }

  const ready = isPracticeReady(block, value, pairs);
  const hasAnswer = block.type === "matching" ? practicePairs(block).length > 0 : acceptedAnswers(block).length > 0;
  return <div className="space-y-5" onKeyDown={(event) => { if (event.key === "Enter" && ready && hasAnswer && !checked && event.target instanceof HTMLInputElement) { event.preventDefault(); setChecked(true); } }}>
    <Banner />
    {block.prompt && <h2 className="text-2xl font-extrabold leading-snug">{block.prompt}</h2>}
    {body}
    {!hasAnswer && <p role="alert" className="text-sm text-muted-foreground">This activity needs an answer key before it can be checked.</p>}
    {checked && <Feedback ok={ok} explanation={block.explanation} />}
    {checked && !ok && block.type !== "matching" && <p className="text-sm text-muted-foreground">Accepted answer: {acceptedAnswers(block).join(" / ")}</p>}
    <div className="flex gap-3">{checked ? <Button type="button" variant="outline" onClick={reset}>Try again</Button> : <Button type="button" disabled={!ready || !hasAnswer} onClick={() => setChecked(true)}>Check</Button>}</div>
  </div>;
}
