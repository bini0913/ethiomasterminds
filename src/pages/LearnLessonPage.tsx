import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, ArrowRight, CheckCircle2, Lightbulb, Loader2, Send, Sigma } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";
import { getUserTier } from "@/lib/getUserTier";
import { getAcademicProfile, resolveAcademicGrade } from "@/lib/academicProfile";

type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; learning_objectives: string[]; estimated_minutes: number | null; content: Record<string, any>; source_reference: string; version: number };
type Block = Record<string, any> & { type: string };
const getBlocks = (content: Record<string, any>): Block[] => content.schemaVersion === 2 && Array.isArray(content.blocks) ? content.blocks : content.schemaVersion === 1 && typeof content.body === "string" ? [{ type: "markdown", body: content.body }] : [];

export default function LearnLessonPage() {
  const { lessonId = "" } = useParams();
  const { user } = useUser();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const challengeMode = params.get("mode") === "challenge";
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [topicTitle, setTopicTitle] = useState("");
  const [unitTitle, setUnitTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Record<number,string>>({});
  const [results, setResults] = useState<Record<number,{is_correct:boolean;correct_option:string;explanation:string}>>({});
  const blocks = useMemo(() => lesson ? getBlocks(lesson.content) : [], [lesson]);
  const visible = useMemo(() => blocks.map((block,index)=>({block,index})).filter(({block})=>!challengeMode || block.type==="question"),[blocks,challengeMode]);

  const load = useCallback(async () => {
    if (!user?.id || !lessonId) return;
    setLoading(true);
    try {
    const client = db as any;
    const profile = await getAcademicProfile(user.id);
    if (!profile) { navigate("/academic/setup", { replace: true }); setLoading(false); return; }
    const { data, error } = await client.from("learn_published_lessons").select("id,topic_id,title,sequence_number,learning_objectives,estimated_minutes,content,source_reference,version").eq("id",lessonId).maybeSingle();
    if (error || !data) { toast.error("This lesson is not available as published content."); navigate("/learn",{replace:true}); setLoading(false); return; }
    const { data: topic } = await client.from("learn_published_topics").select("title,unit_id").eq("id",data.topic_id).maybeSingle();
    if (!topic?.unit_id) { toast.error("This lesson is not connected to a published topic."); navigate("/learn",{replace:true}); setLoading(false); return; }
    const { data: unit } = await client.from("learn_published_units").select("title,grade_level,curriculum_id").eq("id",topic.unit_id).maybeSingle();
    const studentGrade = resolveAcademicGrade(user.grade, profile.grade, 9);
    const curriculumCode = String(profile.curriculum || "").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
    const { data: curriculum } = await client.from("learn_published_curricula").select("id").eq("code",curriculumCode).maybeSingle();
    if (!unit || Number(unit.grade_level) !== studentGrade || !curriculum || unit.curriculum_id !== curriculum.id) {
      toast.error("This lesson does not belong to your selected grade and curriculum.");
      navigate("/learn",{replace:true}); setLoading(false); return;
    }
    setLesson(data as Lesson);
    setTopicTitle(topic.title || "");
    setUnitTitle(unit.title || "");
    const { data: progress } = await client.from("learn_student_lesson_progress").select("current_block,completed,lesson_version").eq("user_id",user.id).eq("lesson_id",lessonId);
    const saved=(progress||[]).find((row:any)=>row.lesson_version===data.version);
    setStep(challengeMode ? 0 : (saved?.current_block||0));
    setLoading(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The lesson could not be loaded. Check your connection.");
      setLoading(false);
    }
  },[challengeMode,lessonId,navigate,user?.grade,user?.id]);

  useEffect(()=>{void load();},[load]);

  const saveProgress=async(position:number,completed=false)=>{
    if(!lesson)return;
    const {error}=await (db as any).rpc("learn_save_lesson_progress",{p_lesson_id:lesson.id,p_lesson_version:lesson.version,p_current_block:position,p_completed:completed});
    if(error)throw error;
  };
  const checkAnswer=async(index:number)=>{
    if(!lesson||!choices[index])return;
    setSaving(true);
    const {data,error}=await (db as any).rpc("learn_submit_lesson_answer",{p_lesson_id:lesson.id,p_block_index:index,p_selected_option:choices[index]});
    setSaving(false);
    if(error){toast.error(error.message||"Could not check your answer.");return;}
    setResults((current)=>({...current,[index]:data}));
  };
  const move=async(next:number)=>{
    if(next<0||next>=visible.length)return;
    try{if(!challengeMode)await saveProgress(visible[next].index);setStep(next);}catch{toast.error("Progress could not be saved. Check your connection.");}
  };
  const finish=async()=>{
    if(!lesson||!blocks.length)return;
    setSaving(true);
    try{await saveProgress(blocks.length-1,true);toast.success("Lesson completed. Your road is updated.");navigate(-1);}catch{toast.error("Could not save lesson completion.");}finally{setSaving(false);}
  };

  if(getUserTier(user?.grade)!=="upper")return null;
  if(loading)return <div className="flex min-h-[55vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin"/>Loading lesson…</div>;
  if(!lesson)return null;
  const active=visible[step];
  const progress=visible.length?Math.round(((step+1)/visible.length)*100):0;
  const renderBlock=({block,index}:{block:Block;index:number})=>{
    if(block.type==="markdown")return <div className="prose prose-slate dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.body||"")}</ReactMarkdown></div>;
    if(block.type==="heading")return <h2 className="text-2xl font-bold">{block.text}</h2>;
    if(block.type==="paragraph")return <p className="text-base leading-8">{block.text}</p>;
    if(block.type==="example")return <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5"><p className="mb-2 text-xs font-bold uppercase text-primary">{block.title||"Worked example"}</p><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.text||"")}</ReactMarkdown></div>;
    if(block.type==="image")return <figure className="space-y-2"><img src={String(block.url||"")} alt={String(block.alt||"")} className="mx-auto max-h-96 max-w-full rounded-xl border object-contain"/>{block.caption&&<figcaption className="text-center text-sm text-muted-foreground">{block.caption}</figcaption>}</figure>;
    if(block.type==="formula")return <div className="rounded-xl bg-muted p-5"><div className="flex items-center gap-2 text-sm font-semibold"><Sigma className="h-4 w-4"/>Formula</div><p className="mt-2 overflow-x-auto font-mono text-lg">{block.text}</p>{block.description&&<p className="mt-2 text-sm text-muted-foreground">{block.description}</p>}</div>;
    if(block.type==="callout")return <aside className="rounded-xl border-l-4 border-primary bg-muted/60 p-4">{block.text}</aside>;
    if(block.type==="divider")return <hr className="border-border"/>;
    if(block.type==="question"){
      const result=results[index];
      const correctText=(block.options||[]).find((option:any)=>option.id===result?.correct_option)?.text;
      return <div className="space-y-4"><Badge variant="outline">Practice question</Badge><h3 className="text-lg font-bold">{block.prompt}</h3><div className="grid gap-2">{(block.options||[]).map((option:any)=><button key={option.id} type="button" disabled={Boolean(result)} onClick={()=>setChoices(current=>({...current,[index]:option.id}))} className={`min-h-12 rounded-xl border p-3 text-left text-sm ${choices[index]===option.id?"border-primary bg-primary/10":"border-border bg-card"}`}>{option.text}</button>)}</div>{!result&&<Button disabled={!choices[index]||saving} onClick={()=>void checkAnswer(index)}><Send className="mr-2 h-4 w-4"/>Check answer</Button>}{result&&<div className={`rounded-xl p-4 ${result.is_correct?"bg-emerald-500/10":"bg-amber-500/10"}`}><p className="font-semibold">{result.is_correct?"Correct — well done.":"Not quite. Review the explanation."}</p>{!result.is_correct&&correctText&&<p className="mt-2 text-sm font-medium">Correct answer: {correctText}</p>}{result.explanation&&<p className="mt-2 text-sm leading-6">{result.explanation}</p>}{!result.is_correct&&<Button className="mt-3" variant="outline" onClick={()=>{setResults(current=>{const next={...current};delete next[index];return next;});setChoices(current=>{const next={...current};delete next[index];return next;});}}>Try again</Button>}</div>}{block.hint&&!result&&<p className="text-sm text-muted-foreground"><Lightbulb className="mr-1 inline h-4 w-4"/>Hint: {block.hint}</p>}</div>;
    }
    return <p className="text-sm text-muted-foreground">This lesson block is not supported yet.</p>;
  };
  return <div className="mx-auto max-w-3xl space-y-5 pb-10">
    <header className="space-y-3"><Button variant="ghost" onClick={()=>navigate(-1)}><ArrowLeft className="mr-2 h-4 w-4"/>Back to learning road</Button><div className="flex flex-wrap gap-2"><Badge variant="outline">Grade {user?.grade}</Badge>{unitTitle&&<Badge variant="secondary">{unitTitle}</Badge>}{challengeMode&&<Badge>Topic questions</Badge>}</div><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Master Minds · Learn</p><h1 className="mt-1 text-3xl font-extrabold">{challengeMode?"Topic questions":lesson.title}</h1><p className="mt-2 text-sm text-muted-foreground">{topicTitle}{lesson.estimated_minutes? ` · ${lesson.estimated_minutes} min`:""}</p></div><div className="space-y-2"><div className="flex justify-between text-xs text-muted-foreground"><span>{challengeMode?"Challenge progress":"Lesson progress"}</span><span>{progress}%</span></div><Progress value={progress}/></div></header>
    {!challengeMode&&lesson.learning_objectives?.length>0&&<Card><CardContent className="p-5"><h2 className="font-bold">What you will learn</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm">{lesson.learning_objectives.map((item,i)=><li key={i}>{item}</li>)}</ul></CardContent></Card>}
    {active?<Card><CardContent className="space-y-5 p-5 sm:p-7"><div className="flex justify-between text-xs text-muted-foreground"><span>{challengeMode?"Question":`Part ${active.index+1} of ${blocks.length}`}</span><span>{step+1} / {visible.length}</span></div>{renderBlock(active)}<div className="flex items-center justify-between border-t border-border pt-4"><Button variant="outline" disabled={step===0} onClick={()=>setStep(v=>Math.max(0,v-1))}><ArrowLeft className="mr-2 h-4 w-4"/>Previous</Button>{step<visible.length-1?<Button onClick={()=>void move(step+1)}>Continue <ArrowRight className="ml-2 h-4 w-4"/></Button>:challengeMode?<Button onClick={()=>navigate(-1)}>Return to road</Button>:<Button disabled={saving} onClick={()=>void finish()}><CheckCircle2 className="mr-2 h-4 w-4"/>Complete lesson</Button>}</div></CardContent></Card>:<Card><CardContent className="p-6 text-center text-sm text-muted-foreground">No {challengeMode?"published questions":"lesson content"} are available in this lesson yet.</CardContent></Card>}
    <div className="rounded-xl bg-muted/50 p-4 text-sm"><p className="font-semibold">Source reference</p><p className="mt-1 text-muted-foreground">{lesson.source_reference}</p></div>
  </div>;
}
