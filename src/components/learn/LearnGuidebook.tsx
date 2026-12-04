import { BookOpen, CheckCircle2, ExternalLink } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Props = { title: string; description?: string; objectives?: string[]; sourceTitle?: string; sourceReference?: string; sourceUrl?: string | null };

export default function LearnGuidebook({ title, description, objectives = [], sourceTitle, sourceReference, sourceUrl }: Props) {
  const mobile = useIsMobile();
  const contents = <>
      {description && <p className="text-sm leading-7">{description}</p>}
      {objectives.length > 0 && <section className="space-y-3">
        <h3 className="font-bold">Learning objectives</h3>
        <ul className="space-y-3">{objectives.map((objective, index) => <li key={index} className="flex gap-3 text-sm leading-6"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-primary" /><span>{objective}</span></li>)}</ul>
      </section>}
      {(sourceTitle || sourceReference) && <section className="space-y-2 border-t border-border pt-4">
        <h3 className="text-xs font-bold uppercase text-muted-foreground">Textbook reference</h3>
        {sourceTitle && <p className="font-semibold">{sourceTitle}</p>}
        {sourceReference && <p className="text-sm text-muted-foreground">{sourceReference}</p>}
        {sourceUrl && <Button asChild variant="link" className="px-0"><a href={sourceUrl} target="_blank" rel="noreferrer">Open textbook<ExternalLink /></a></Button>}
      </section>}
  </>;
  const trigger = <Button variant="outline"><BookOpen />Guidebook</Button>;
  return mobile ? <Sheet><SheetTrigger asChild>{trigger}</SheetTrigger><SheetContent side="bottom" className="learn-guidebook"><SheetHeader className="pr-12 text-left"><SheetTitle>{title}</SheetTitle><SheetDescription>Unit guidebook</SheetDescription></SheetHeader>{contents}</SheetContent></Sheet> : <Dialog><DialogTrigger asChild>{trigger}</DialogTrigger><DialogContent className="learn-guidebook max-w-xl"><DialogHeader className="pr-10"><DialogTitle>{title}</DialogTitle><DialogDescription>Unit guidebook</DialogDescription></DialogHeader>{contents}</DialogContent></Dialog>;
}