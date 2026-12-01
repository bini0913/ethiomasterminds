import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { CheckCircle2, Lightbulb, Loader2, Sigma, X, XCircle, Trophy, Target, Flame } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";
import { getUserTier } from "@/lib/getUserTier";
import { getAcademicProfile, resolveAcademicGrade } from "@/lib/academicProfile";

type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; learning_objectives: string[]; estimated_minutes: number | null; content: Record<string, any>; source_reference: string; version: number };
type Block = Record<string, any> & { type: string };
type ChallengeQuestion = { block: Block; index: number; lessonId: string; sourceReference: string };
const getBlocks = (content: Record<string, any>): Block[] => content.schemaVersion === 2 && Array.isArray(content.blocks) ? content.blocks : content.schemaVersion === 1 && typeof content.body === "string" ? [{ type: "markdown", body: content.body }] : [];

export default function LearnLessonPage() {
  const { lessonId = "" } = useParams();
  const { user } = useUser();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const challengeMode = params.get("mode") === "challenge";
  const challengeTopicId = params.get("topicId") || "";
  const reduceMotion = useReducedMotion();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [challengeQuestions, setChallengeQuestions] = useState<ChallengeQuestion[]>([]);
  const [topicTitle, setTopicTitle] = useState("");
  const [unitTitle, setUnitTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Record<string,string>>({});
  const [done, setDone] = useState(false);
  const [results, setResults] = useState<Record<string,{is_correct:boolean;correct_option:string;explanation:string}>>({});
  const blocks = useMemo(() => lesson ? getBlocks(lesson.content) : [], [lesson]);
  const visible = useMemo(() => challengeTopicId
    ? challengeQuestions.map((question) => ({ ...question, key: `${question.lessonId}:${question.index}` }))
    : blocks.map((block,index)=>({block,index,lessonId:lesson?.id || "",sourceReference:lesson?.source_reference || "",key:String(index)})).filter(({block})=>!challengeMode || block.type==="question"),
  [blocks,challengeMode,challengeQuestions,challengeTopicId,lesson]);

  const load = useCallback(async () => {
    if (!user?.id || (!lessonId && !challengeTopicId)) return;
    setLoading(true);
    try {
    const client = db as any;
    const profile = await getAcademicProfile(user.id);
    if (!profile) { navigate("/academic/setup", { replace: true }); setLoading(false); return; }

    if (challengeTopicId) {
      const { data: topic } = await client.from("learn_published_topics").select("title,unit_id").eq("id",challengeTopicId).maybeSingle();
      if (!topic?.unit_id) { toast.error("This topic is not available as published content."); navigate("/learn",{replace:true}); setLoading(false); return; }
      const { data: unit } = await client.from("learn_published_units").select("title,grade_level,curriculum_id").eq("id",topic.unit_id).maybeSingle();
      const studentGrade = resolveAcademicGrade(user.grade, profile.grade, 9);
      const curriculumCode = String(profile.curriculum || "").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
      const { data: curriculum } = await client.from("learn_published_curricula").select("id").eq("code",curriculumCode).maybeSingle();
      if (!unit || Number(unit.grade_level) !== studentGrade || !curriculum || unit.curriculum_id !== curriculum.id) {
        toast.error("This topic does not belong to your selected grade and curriculum.");
        navigate("/learn",{replace:true}); setLoading(false); return;
      }
      const { data: lessonRows, error: lessonsError } = await client.from("learn_published_lessons")
        .select("id,topic_id,title,sequence_number,learning_objectives,estimated_minutes,content,source_reference,version")
        .eq("topic_id",challengeTopicId)
        .order("sequence_number",{ascending:true});
      if (lessonsError) throw lessonsError;
      const topicLessons = (lessonRows || []) as Lesson[];
      const questionPool: ChallengeQuestion[] = topicLessons.flatMap((topicLesson) =>
        getBlocks(topicLesson.content)
          .map((block,index) => ({ block,index,lessonId:topicLesson.id,sourceReference:topicLesson.source_reference }))
          .filter((item) => item.block.type === "question")
      );
      if (!topicLessons.length || !questionPool.length) {
        toast.error("This topic does not have published challenge questions yet.");
        navigate("/learn",{replace:true}); setLoading(false); return;
      }
      setLesson(topicLessons[0]);
      setChallengeQuestions(questionPool);
      setTopicTitle(topic.title || "");
      setUnitTitle(unit.title || "");
      setStep(0);
      setLoading(false);
      return;
    }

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
    setChallengeQuestions([]);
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
  },[challengeMode,challengeTopicId,lessonId,navigate,user?.grade,user?.id]);

  useEffect(()=>{void load();},[load]);

  const saveProgress=async(position:number,completed=false)=>{
    if(!lesson)return;
    const {error}=await (db as any).rpc("learn_save_lesson_progress",{p_lesson_id:lesson.id,p_lesson_version:lesson.version,p_current_block:position,p_completed:completed});
    if(error)throw error;
  };
  const checkAnswer=async(question:{lessonId:string;index:number;key:string})=>{
    if(!choices[question.key])return;
    setSaving(true);
    const {data,error}=await (db as any).rpc("learn_submit_lesson_answer",{p_lesson_id:question.lessonId,p_block_index:question.index,p_selected_option:choices[question.key]});
    setSaving(false);
    if(error){toast.error(error.message||"Could not check your answer.");return;}
    setResults((current)=>({...current,[question.key]:data}));
  };
  const move=async(next:number)=>{
    if(next<0||next>=visible.length)return;
    try{if(!challengeMode)await saveProgress(visible[next].index);setStep(next);}catch{toast.error("Progress could not be saved. Check your connection.");}
  };
  const finish=async()=>{
    if(!lesson||!blocks.length)return;
    setSaving(true);
    try{await saveProgress(blocks.length-1,true);setDone(true);}catch{toast.error("Could not save lesson completion.");}finally{setSaving(false);}
  };

  if(getUserTier(user?.grade)!=="upper")return null;
  if(loading)return <div className="flex min-h-[55vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin"/>Loading lesson…</div>;
  if(!lesson)return null;
  const active=visible[step];
  const progress=visible.length?Math.round(((done?visible.length:step)/visible.length)*100):0;
  const isQuestion=active?.block.type==="question";
  const result=active?results[active.key]:undefined;
  const questionResults=visible.filter(v=>v.block.type==="question").map(v=>results[v.key]).filter(Boolean);
  const correctCount=questionResults.filter(r=>r!.is_correct).length;
  const letters=["A","B","C","D","E","F"];
  const resetQuestion=(key:string)=>{setResults(c=>{const n={...c};delete n[key];return n;});setChoices(c=>{const n={...c};delete n[key];return n;});};
  const goNext=()=>{ if(step<visible.length-1) void move(step+1); else if(challengeMode) setDone(true); else void finish(); };

  const renderBlock=({block,index,key}:{block:Block;index:number;key:string})=>{
    if(block.type==="markdown")return <div className="prose prose-slate dark:prose-invert max-w-none text-lg"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.body||"")}</ReactMarkdown></div>;
    if(block.type==="heading")return <h2 className="text-3xl font-extrabold tracking-tight">{block.text}</h2>;
    if(block.type==="paragraph")return <p className="text-lg leading-8">{block.text}</p>;
    if(block.type==="example")return <div className="rounded-3xl border-2 border-primary/25 bg-primary/5 p-6"><p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-primary">{block.title||"Worked example"}</p><div className="prose prose-slate dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.text||"")}</ReactMarkdown></div></div>;
    if(block.type==="image")return <figure className="space-y-2"><img src={String(block.url||"")} alt={String(block.alt||"")} className="mx-auto max-h-96 max-w-full rounded-2xl border object-contain"/>{block.caption&&<figcaption className="text-center text-sm text-muted-foreground">{block.caption}</figcaption>}</figure>;
    if(block.type==="formula")return <div className="rounded-3xl border-2 border-border bg-muted/60 p-6"><div className="flex items-center gap-2 text-sm font-bold"><Sigma className="h-4 w-4"/>Formula</div><p className="mt-3 overflow-x-auto font-mono text-2xl">{block.text}</p>{block.description&&<p className="mt-3 text-sm text-muted-foreground">{block.description}</p>}</div>;
    if(block.type==="callout")return <aside className="flex gap-3 rounded-3xl border-2 border-primary/25 bg-primary/5 p-5 text-base"><Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-primary"/><span>{block.text}</span></aside>;
    if(block.type==="divider")return <hr className="border-border"/>;
    if(block.type==="question"){
      const r=results[key];
      return <div className="space-y-5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-primary">{challengeMode?"Challenge question":"Practice question"}</p>
        <h2 className="text-2xl font-extrabold leading-snug">{block.prompt}</h2>
        <div className="grid gap-3" role="radiogroup" aria-label="Answer choices">{(block.options||[]).map((option:any,i:number)=>{
          const selected=choices[index]===option.id;
          const isRight=r&&option.id===r.correct_option;
          const isWrong=r&&selected&&!r.is_correct;
          const tone=isRight?"border-primary bg-primary/10 shadow-[0_4px_0_hsl(var(--primary)/0.5)]":isWrong?"border-destructive bg-destructive/10 shadow-[0_4px_0_hsl(var(--destructive)/0.5)]":selected?"border-primary bg-primary/5 shadow-[0_4px_0_hsl(var(--primary)/0.45)]":"border-border bg-card shadow-[0_4px_0_hsl(var(--border))]";
          const badge=isRight?"bg-primary text-primary-foreground border-primary":isWrong?"bg-destructive text-destructive-foreground border-destructive":selected?"bg-primary text-primary-foreground border-primary":"bg-background text-muted-foreground border-border";
          return <button key={option.id} type="button" role="radio" aria-checked={selected} disabled={Boolean(r)} onClick={()=>setChoices(c=>({...c,[index]:option.id}))} className={`flex min-h-14 items-center gap-4 rounded-2xl border-2 p-3 text-left text-base font-semibold transition-all active:translate-y-1 active:shadow-none disabled:cursor-default ${tone}`}>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold ${badge}`}>{letters[i]||i+1}</span>
            <span>{option.text}</span>
          </button>;})}
        </div>
        {block.hint&&!r&&<p className="text-sm text-muted-foreground"><Lightbulb className="mr-1 inline h-4 w-4"/>Hint: {block.hint}</p>}
      </div>;
    }
    return <p className="text-sm text-muted-foreground">This lesson block is not supported yet.</p>;
  };

  if(done){
    const total=questionResults.length;
    const acc=total?Math.round((correctCount/total)*100):null;
    return <div className="learn-lesson-completion mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <motion.div initial={reduceMotion ? false : {scale:0.4,rotate:-12,opacity:0}} animate={{scale:1,rotate:0,opacity:1}} transition={reduceMotion ? {duration:0} : {type:"spring",stiffness:220,damping:14}} className="flex h-28 w-28 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_0_hsl(var(--primary)/0.5)]"><Trophy className="h-14 w-14"/></motion.div>
      <motion.div initial={reduceMotion ? false : {y:12,opacity:0}} animate={{y:0,opacity:1}} transition={reduceMotion ? {duration:0} : {delay:0.2}}>
        <h1 className="text-3xl font-extrabold">{challengeMode?"Topic practice complete":"Lesson complete!"}</h1>
        <p className="mt-2 leading-6 text-muted-foreground">{challengeMode?"Your topic status is calculated from completed lessons and evidence across the published topic questions.":`${lesson.title} is complete. Your learning road has been updated.`}</p>
      </motion.div>
      <motion.div initial={reduceMotion ? false : {y:12,opacity:0}} animate={{y:0,opacity:1}} transition={reduceMotion ? {duration:0} : {delay:0.35}} className="grid w-full grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-primary/30 p-4"><Target className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{acc===null?"—":`${acc}%`}</p><p className="text-xs font-semibold uppercase text-muted-foreground">Accuracy</p></div>
        <div className="rounded-2xl border-2 border-accent/40 p-4"><Flame className="mx-auto h-5 w-5 text-accent"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{correctCount}/{total}</p><p className="text-xs font-semibold uppercase text-muted-foreground">Correct</p></div>
      </motion.div>
      <Button size="lg" className="w-full font-extrabold uppercase tracking-wide" onClick={()=>navigate(-1)}>Back to learning road</Button>
    </div>;
  }

  return <div className="learn-lesson-shell mx-auto flex min-h-[80vh] max-w-2xl flex-col px-3 pb-44 sm:px-4">
    <header className="learn-lesson-header sticky top-0 z-20 -mx-3 flex items-center gap-3 border-b border-border/70 bg-background/90 px-3 py-3 backdrop-blur-xl sm:-mx-4 sm:px-4">
      <button type="button" aria-label="Close lesson" onClick={()=>navigate(-1)} className="rounded-full p-2 text-muted-foreground hover:bg-muted"><X className="h-6 w-6"/></button>
      <div className="h-4 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className="h-full rounded-full bg-primary" animate={{width:`${Math.max(progress,4)}%`}} transition={{type:"spring",stiffness:120,damping:20}}/>
      </div>
      <span className="w-10 text-right text-xs font-bold tabular-nums text-muted-foreground">{step+1}/{visible.length||1}</span>
    </header>
    <div className="mt-2 text-xs font-semibold text-muted-foreground">{challengeMode?`${topicTitle} · Topic challenge`:`${unitTitle?unitTitle+" · ":""}${lesson.title}`}</div>
    {step===0&&!challengeMode&&lesson.learning_objectives?.length>0&&<div className="mt-4 rounded-2xl bg-muted/50 p-4 text-sm"><p className="font-bold">What you will learn</p><ul className="mt-2 list-disc space-y-1 pl-5">{lesson.learning_objectives.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
    <div className="learn-lesson-content mt-5 flex-1 rounded-3xl border border-border/70 bg-card p-4 shadow-sm sm:mt-6 sm:p-7">
      <AnimatePresence mode="wait">
        {active?<motion.div key={step} initial={reduceMotion ? false : {opacity:0,x:40}} animate={{opacity:1,x:0}} exit={reduceMotion ? undefined : {opacity:0,x:-40}} transition={reduceMotion ? {duration:0} : {duration:0.22}}>{renderBlock(active)}</motion.div>
        :<p className="py-10 text-center text-muted-foreground">No {challengeMode?"published questions":"lesson content"} are available in this lesson yet.</p>}
      </AnimatePresence>
      {step===visible.length-1&&<p className="mt-10 text-xs text-muted-foreground">Source: {active.sourceReference}</p>}
    </div>

    <div className={`learn-lesson-feedback fixed inset-x-0 bottom-0 z-30 border-t border-border/80 shadow-[0_-12px_32px_hsl(var(--foreground)/.08)] transition-colors ${result?(result.is_correct?"border-primary/30 bg-primary/10":"border-destructive/30 bg-destructive/10"):"border-border bg-background"} backdrop-blur`}>
      <div className="mx-auto max-w-2xl px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <AnimatePresence>
          {result&&<motion.div initial={reduceMotion ? false : {y:30,opacity:0}} animate={{y:0,opacity:1}} exit={reduceMotion ? undefined : {y:30,opacity:0}} className="mb-3 flex gap-3">
            {result.is_correct?<CheckCircle2 className="h-8 w-8 shrink-0 text-primary"/>:<XCircle className="h-8 w-8 shrink-0 text-destructive"/>}
            <div className="min-w-0"><p className={`text-lg font-extrabold ${result.is_correct?"text-primary":"text-destructive"}`}>{result.is_correct?"Excellent!":"Not quite"}</p>
              {!result.is_correct&&(()=>{const t=(active!.block.options||[]).find((o:any)=>o.id===result.correct_option)?.text;return t?<p className="text-sm font-semibold">Correct answer: {t}</p>:null;})()}
              {result.explanation&&<p className="mt-1 text-sm leading-6">{result.explanation}</p>}</div>
          </motion.div>}
        </AnimatePresence>
        <div className="flex gap-3">
          {result&&!result.is_correct&&!challengeMode&&<Button variant="outline" size="lg" className="flex-1 font-extrabold uppercase" onClick={()=>resetQuestion(active!.key)}>Try again</Button>}
          {isQuestion&&!result
            ?<Button size="lg" className="flex-1 font-extrabold uppercase tracking-wide" disabled={!choices[active!.index]||saving} onClick={()=>void checkAnswer(active!)}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:"Check"}</Button>
            :<Button size="lg" variant={result&&!result.is_correct?"destructive":"default"} className="flex-1 font-extrabold uppercase tracking-wide" disabled={saving||!active} onClick={goNext}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:step<visible.length-1?"Continue":challengeMode?"See results":"Finish lesson"}</Button>}
        </div>
      </div>
    </div>
  </div>;
}
