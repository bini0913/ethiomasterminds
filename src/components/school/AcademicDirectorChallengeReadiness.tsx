import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarCheck, FileQuestion, RefreshCw, Search, ShieldCheck, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SchoolEmptyState, SchoolMetric, SchoolPageHeading, SchoolPanel, SchoolSecondaryButton } from "@/components/school/SchoolPortalPrimitives";

type EventRow = { id:string; title:string; event_type:string; grade_labels:string[]; subject_name:string; question_count:number|null; starts_at:string; ends_at:string; status:string; academic_year_name?:string };
type SetRow = { quiz_id:string; title:string; grade_label:string|null; subject_name:string|null; review_status:string; question_count:number };
const labelStatus=(status:string)=>status==="approved"?"Approved":status==="pending"?"Pending":status==="rejected"?"Returned":"Not submitted";
const badge=(status:string)=>status==="ready"?"bg-emerald-50 text-emerald-700":status==="needs_review"?"bg-amber-50 text-amber-700":"bg-slate-100 text-slate-700";
export default function AcademicDirectorChallengeReadiness({schoolId}:{schoolId?:string}) {
 const db=supabase as any; const [events,setEvents]=useState<EventRow[]>([]); const [sets,setSets]=useState<SetRow[]>([]);
 const [loading,setLoading]=useState(false); const [error,setError]=useState(""); const [search,setSearch]=useState("");
 const load=useCallback(async()=>{if(!schoolId){setEvents([]);setSets([]);return;}setLoading(true);setError("");
  const [e,q]=await Promise.all([db.rpc("school_academic_director_list_events",{p_school_id:schoolId}),db.rpc("school_academic_director_question_bank",{p_school_id:schoolId})]);
  if(e.error||q.error){setError(e.error?.message||q.error?.message||"Readiness data could not be loaded.");setEvents([]);setSets([]);}
  else {setEvents((e.data??[]) as EventRow[]);setSets((q.data??[]) as SetRow[]);}
  setLoading(false);
 },[schoolId]);
 useEffect(()=>{void load();},[load]);
 const readiness=useMemo(()=>events.map(event=>{
  const matching=sets.filter(s=>(event.grade_labels||[]).includes(s.grade_label||"")&&(!event.subject_name||!s.subject_name||s.subject_name.toLowerCase()===event.subject_name.toLowerCase()));
  const approved=matching.filter(s=>s.review_status==="approved"); const pending=matching.filter(s=>s.review_status==="pending");
  const approvedQuestions=approved.reduce((sum,s)=>sum+Number(s.question_count||0),0); const requested=Number(event.question_count||0);
  const state=approved.length===0?"missing":pending.length>0|| (requested>0&&approvedQuestions<requested)?"needs_review":"ready";
  return {...event,matching,approved,pending,approvedQuestions,requested,state};
 }),[events,sets]);
 const visible=readiness.filter(e=>!search||[e.title,e.subject_name,e.grade_labels.join(" "),e.academic_year_name].some(v=>(v||"").toLowerCase().includes(search.toLowerCase())));
 const ready=readiness.filter(e=>e.state==="ready").length, review=readiness.filter(e=>e.state==="needs_review").length, missing=readiness.filter(e=>e.state==="missing").length;
 return <div className="space-y-5">
  <SchoolPageHeading title="Challenge readiness" description="Coordinate planned competitions with approved school question sets by grade and subject. This is a planning aid; it does not publish events or activate student participation." action={<SchoolSecondaryButton onClick={()=>void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4"/>Refresh</SchoolSecondaryButton>}/>
  {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SchoolMetric label="Planned events" value={events.length} icon={CalendarCheck}/><SchoolMetric label="Question coverage ready" value={ready} detail="Approved question supply meets planned count (when specified)" icon={ShieldCheck}/><SchoolMetric label="Needs review" value={review} detail="Approved coverage is incomplete or pending sets exist" icon={AlertCircle}/><SchoolMetric label="Missing question coverage" value={missing} detail="No matching approved question set found" icon={FileQuestion}/></div>
  <SchoolPanel title="Event and question-set coverage" description="Matching uses configured grade labels and the event subject. When no subject is specified, matching sets across subjects are included.">
   <div className="relative mb-4"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400"/><input aria-label="Search challenge readiness" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search event, grade or subject"/></div>
   {loading?<p className="py-6 text-center text-sm text-slate-500">Loading challenge readiness…</p>:visible.length===0?<SchoolEmptyState title="No planned events found" description="Create events in Competitions & Events to track their question-set readiness here."/>:
   <div className="space-y-3">{visible.map(e=><div key={e.id} className="rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold text-slate-900">{e.title}</p><p className="mt-1 text-xs text-slate-500">{e.event_type} · {e.subject_name||"All subjects"} · {(e.grade_labels||[]).join(", ")}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge(e.state)}`}>{e.state==="ready"?"Ready":e.state==="needs_review"?"Needs review":"Question sets missing"}</span></div>
    <div className="mt-3 grid gap-3 sm:grid-cols-3 text-sm"><div><p className="text-xs text-slate-500">Approved question supply</p><p className="font-semibold">{e.approvedQuestions}{e.requested? ` / ${e.requested} planned`:" questions"}</p></div><div><p className="text-xs text-slate-500">Matching approved sets</p><p className="font-semibold">{e.approved.length}</p></div><div><p className="text-xs text-slate-500">Sets pending review</p><p className="font-semibold">{e.pending.length}</p></div></div>
    {e.matching.length>0&&<div className="mt-3 border-t border-slate-100 pt-3"><p className="text-xs font-semibold text-slate-500">Matching inventory (titles and review status only)</p><ul className="mt-2 space-y-1">{e.matching.slice(0,8).map(s=><li key={s.quiz_id} className="flex flex-wrap justify-between gap-2 text-sm"><span>{s.title} · {s.grade_label||"Grade unspecified"} · {s.question_count} questions</span><span className="text-xs text-slate-500">{labelStatus(s.review_status)}</span></li>)}</ul>{e.matching.length>8&&<p className="mt-1 text-xs text-slate-500">Showing 8 of {e.matching.length} matching sets.</p>}</div>}
    <p className="mt-3 text-xs text-slate-500">Question content and answer keys are not shown. Readiness is a coverage indicator, not a quality judgment.</p>
   </div>)}</div>}
  </SchoolPanel>
 </div>;
}