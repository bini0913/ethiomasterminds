import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, BookOpen, ExternalLink, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

type Props = { lessonTitle: string; topic: string; text: string; hint?: string; explanation?: string; returnPath: string; challenge: boolean };

/** Uses the existing tutor screen; never sends an automatic model request or exposes answer keys. */
export default function LearnLessonHelp({ lessonTitle, topic, text, hint, explanation, returnPath, challenge }: Props) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ask = (request: string) => navigate("/ai-tutor", { state: {
    learnPrompt: `${request}\nLesson: ${lessonTitle}\nTopic: ${topic}\nCurrent material: ${text.slice(0, 2000)}`,
    learnReturnPath: returnPath,
  } });
  return <Sheet open={open} onOpenChange={setOpen}>
    <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Lesson help" title="Lesson help"><Bot /></Button></SheetTrigger>
    <SheetContent className="flex w-full flex-col gap-6 overflow-y-auto sm:max-w-md">
      <SheetHeader><SheetTitle>Learning support</SheetTitle><SheetDescription>{lessonTitle}</SheetDescription></SheetHeader>
      <section className="space-y-3 border-b border-border pb-5">
        <h2 className="flex items-center gap-2 text-sm font-bold"><BookOpen className="h-4 w-4" />Textbook support</h2>
        {hint ? <div className="border-l-2 border-primary pl-3"><p className="flex items-center gap-2 text-xs font-bold text-primary"><Lightbulb className="h-4 w-4" />Author’s hint</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{hint}</p></div> : <p className="text-sm text-muted-foreground">No additional hint is provided for this card.</p>}
        {explanation && <div><h3 className="text-xs font-bold text-primary">Answer explanation</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{explanation}</p></div>}
      </section>
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold"><Bot className="h-4 w-4" />Plus · supplementary AI help</h2>
        {challenge ? <p className="text-sm leading-6 text-muted-foreground">Finish your challenge first. Plus is available for lesson practice, not for answering challenge questions.</p> : <>
          <p className="text-sm leading-6 text-muted-foreground">Continue in Plus with this lesson’s context. AI guidance is supplementary, not official textbook content. Your last saved lesson position is kept.</p>
          <div className="grid gap-2">{["Explain this more simply", "Give me another example", "Help me understand this step"].map(request => <Button key={request} variant="outline" className="h-auto min-h-11 justify-between whitespace-normal text-left" onClick={() => ask(request)}>{request}<ExternalLink className="shrink-0" /></Button>)}</div>
        </>}
      </section>
    </SheetContent>
  </Sheet>;
}