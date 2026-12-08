import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, Lightbulb, Monitor, RotateCcw, Smartphone, Tablet, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import LessonReadingBlock, { type LessonBlock } from "./LessonReadingBlock";

type Device = "phone" | "tablet" | "desktop";
const devices = [{ id: "phone" as const, label: "Phone", icon: Smartphone }, { id: "tablet" as const, label: "Tablet", icon: Tablet }, { id: "desktop" as const, label: "Desktop", icon: Monitor }];

export default function LessonStudentPreview({ value, title, sourceReference }: { value: string; title: string; sourceReference?: string }) {
  const [open, setOpen] = useState(false);
  const [device, setDevice] = useState<Device>("phone");
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState("");
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const parsed = useMemo(() => {
    try {
      const content = JSON.parse(value);
      if (!Array.isArray(content.blocks) || !content.blocks.every((block: unknown) => block && typeof block === "object" && "type" in block)) return null;
      return content.blocks as LessonBlock[];
    } catch { return null; }
  }, [value]);
  const blocks = parsed || [];
  const position = Math.min(step, Math.max(0, blocks.length - 1));
  const active = blocks[position];
  useEffect(() => { setSelected(""); setChecked(false); setHint(false); }, [value, position]);
  const question = active?.type === "question";
  const correct = checked && selected === active?.answerKey;
  const options: Array<{ id: string; text: string }> = Array.isArray(active?.options) ? active.options : [];
  const next = () => { setStep(Math.min(position + 1, blocks.length - 1)); setSelected(""); setChecked(false); setHint(false); };

  return <Sheet open={open} onOpenChange={setOpen} modal={false}>
    <SheetTrigger asChild><Button type="button" variant="outline"><Eye />Student preview</Button></SheetTrigger>
    <SheetContent side="right" className="learn-preview-drawer w-full max-w-full sm:w-[85vw] sm:max-w-[1100px]" onInteractOutside={(event) => event.preventDefault()}>
      <SheetHeader className="pr-12 text-left"><SheetTitle>Student preview</SheetTitle><SheetDescription>Unsaved draft · no progress or answers are recorded</SheetDescription></SheetHeader>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div className="inline-flex gap-1 rounded-lg border border-border bg-muted p-1" role="group" aria-label="Preview device">
          {devices.map(({ id, label, icon: Icon }) => <Button type="button" key={id} variant={device === id ? "secondary" : "ghost"} size="sm" aria-pressed={device === id} onClick={() => setDevice(id)}><Icon /><span>{label}</span></Button>)}
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Restart preview" title="Restart preview" onClick={() => { setStep(0); setSelected(""); setChecked(false); setHint(false); }}><RotateCcw /></Button>
      </div>
      <div className="learn-preview-stage min-h-0 flex-1 overflow-y-auto bg-muted/40 p-2 sm:p-4">
        <div className={`learn-preview-player learn-preview-${device} mx-auto flex min-h-full flex-col border border-border bg-background text-foreground`}>
          <header className="flex items-center gap-3 border-b border-border p-4"><div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${blocks.length ? ((position + 1) / blocks.length) * 100 : 0}%` }} /></div><span className="text-xs font-bold tabular-nums text-muted-foreground">{blocks.length ? position + 1 : 0}/{blocks.length}</span></header>
          <div className="learn-lesson-content min-w-0 flex-1 space-y-6 p-4 sm:p-6">
            <p className="text-xs font-semibold text-muted-foreground">{title || "Untitled lesson"}</p>
            {!parsed ? <p role="alert" className="text-sm text-destructive">Fix the lesson JSON to preview it.</p> : !active ? <p className="py-8 text-center text-sm text-muted-foreground">Add a lesson block to begin.</p> : question ? <div className="space-y-4">
              <p className="text-xs font-bold uppercase text-primary">Practice question</p><h2 className="text-2xl font-extrabold leading-snug">{active.prompt || "Question not written yet"}</h2>
              <div role="radiogroup" aria-label="Preview answer choices" className="grid gap-3">{options.map((option, index) => <Button type="button" variant="ghost" role="radio" aria-checked={selected === option.id} key={option.id} disabled={checked} onClick={() => setSelected(option.id)} className={`learn-answer-choice h-auto min-h-14 justify-start gap-3 whitespace-normal border-2 p-3 text-left ${checked && option.id === active.answerKey ? "border-success bg-success/10" : selected === option.id ? "border-primary bg-primary/5" : "border-border bg-card"}`}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-border text-sm font-bold">{String.fromCharCode(65 + index)}</span><span className="min-w-0 break-words">{option.text || "Empty answer"}</span></Button>)}</div>
              {active.hint && !checked && <div><Button type="button" variant="ghost" aria-expanded={hint} onClick={() => setHint(!hint)}><Lightbulb />{hint ? "Hide hint" : "Show hint"}</Button>{hint && <p className="mt-2 text-sm leading-6 text-muted-foreground">{active.hint}</p>}</div>}
            </div> : <LessonReadingBlock key={`${position}:${JSON.stringify(active)}`} block={active} />}
            {sourceReference && <p className="border-t border-border pt-4 text-xs text-muted-foreground">Source: {sourceReference}</p>}
          </div>
          <footer className="sticky bottom-0 space-y-3 border-t border-border bg-background p-4">
            {checked && <div role="status" className="flex gap-2 text-sm">{correct ? <CheckCircle2 className="h-6 w-6 shrink-0 text-success" /> : <XCircle className="h-6 w-6 shrink-0 text-destructive" />}<div className="min-w-0"><p className="font-bold">{correct ? "Excellent!" : "Not quite"}</p>{!correct && <p>Correct answer: {options.find(option => option.id === active?.answerKey)?.text || "Answer key missing"}</p>}{active?.explanation && <p className="mt-1 leading-6">{active.explanation}</p>}</div></div>}
            <div className="flex gap-2">{position > 0 && <Button type="button" variant="ghost" size="icon" aria-label="Previous preview card" onClick={() => setStep(position - 1)}><ArrowLeft /></Button>}{question && !checked ? <Button type="button" className="flex-1" disabled={!selected} onClick={() => setChecked(true)}>Check</Button> : <Button type="button" className="flex-1" disabled={!active} onClick={position < blocks.length - 1 ? next : () => { setStep(0); setSelected(""); setChecked(false); }}> {position < blocks.length - 1 ? "Continue" : "Restart preview"}</Button>}</div>
          </footer>
        </div>
      </div>
    </SheetContent>
  </Sheet>;
}