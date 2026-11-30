import React, { useEffect, useMemo, useState } from "react";
import { Send, RefreshCw, ClipboardList, Users, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SchoolPageHeading, SchoolPanel, SchoolEmptyState, SchoolStatus } from "@/components/school/SchoolPortalPrimitives";

type Escalation = {
  id:string; category:string; urgency:string; subject:string; summary:string; requested_action:string;
  status:string; director_response:string|null; created_at:string; updated_at:string; target_membership_id:string|null;
};

export function ViceDirectorEscalations({schoolId,divisionScope,canReview}:{schoolId:string;divisionScope:string;canReview:boolean}) {
  const [rows,setRows]=useState<Escalation[]>([]);
  const [busy,setBusy]=useState(false);
  const [category,setCategory]=useState("operations");
  const [urgency,setUrgency]=useState("normal");
  const [subject,setSubject]=useState("");
  const [summary,setSummary]=useState("");
  const [action,setAction]=useState("");
  const [responseDrafts,setResponseDrafts]=useState<Record<string,string>>({});
  const [reviewActions,setReviewActions]=useState<Record<string,string>>({});
  const reload=async()=>{
    setBusy(true);
    const {data,error}=await supabase.rpc("school_division_escalation_list" as any,{p_school_id:schoolId,p_division_scope:divisionScope});
    setBusy(false);
    if(error){toast.error(error.message||"Escalations could not be loaded.");return;}
    setRows((data||[]) as Escalation[]);
  };
  useEffect(()=>{void reload();},[schoolId,divisionScope]);
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(subject.trim().length<3||summary.trim().length<10||action.trim().length<3){toast.error("Complete all fields with the minimum required detail.");return;}
    setBusy(true);
    const {error}=await supabase.rpc("school_division_escalation_create" as any,{
      p_school_id:schoolId,p_division_scope:divisionScope,p_category:category,p_urgency:urgency,
      p_subject:subject.trim(),p_summary:summary.trim(),p_requested_action:action.trim(),p_target_membership_id:null,
    });
    setBusy(false);
    if(error){toast.error(error.message||"Escalation could not be submitted.");return;}
    toast.success("Escalation sent to the Division Director.");
    setSubject("");setSummary("");setAction("");void reload();
  };
  const review=async(row:Escalation)=>{
    const next=reviewActions[row.id]||"acknowledged";
    if(next==="returned"&&!responseDrafts[row.id]?.trim()){toast.error("Add a response when returning an escalation.");return;}
    setBusy(true);
    const {error}=await supabase.rpc("school_division_escalation_review" as any,{p_escalation_id:row.id,p_action:next,p_response:responseDrafts[row.id]||""});
    setBusy(false);
    if(error){toast.error(error.message||"Review action failed.");return;}
    toast.success("Escalation updated.");void reload();
  };
  return <div className="space-y-5">
    <SchoolPageHeading title="Division escalation workspace" description="Submit and track structured operational escalations with the Division Director. The backend enforces your active appointment and division scope."/>
    {!canReview&&<SchoolPanel title="Submit an escalation" description="Provide a clear summary and requested action. Avoid including sensitive personal details unless the approved workflow requires them.">
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <label className="text-sm">Category<select value={category} onChange={e=>setCategory(e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"><option value="attendance">Attendance</option><option value="academic">Academic</option><option value="student_support">Student support</option><option value="staff_followup">Staff follow-up</option><option value="operations">Operations</option><option value="other">Other</option></select></label>
        <label className="text-sm">Urgency<select value={urgency} onChange={e=>setUrgency(e.target.value)} className="mt-1 w-full rounded-lg border p-2.5"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
        <label className="text-sm md:col-span-2">Subject<input value={subject} maxLength={180} onChange={e=>setSubject(e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" placeholder="Brief subject"/></label>
        <label className="text-sm md:col-span-2">Summary<textarea value={summary} maxLength={3000} rows={3} onChange={e=>setSummary(e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" placeholder="Describe the issue and context"/></label>
        <label className="text-sm md:col-span-2">Requested action<textarea value={action} maxLength={1500} rows={2} onChange={e=>setAction(e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" placeholder="What decision or support is needed?"/></label>
        <div className="md:col-span-2"><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Send className="h-4 w-4"/>{busy?"Submitting…":"Submit escalation"}</button></div>
      </form>
    </SchoolPanel>}
    <SchoolPanel title={canReview?"Escalations requiring Division Director review":"My submitted escalations"} description="Live records returned by the division-scoped escalation RPC.">
      <div className="mb-3 flex justify-end"><button onClick={()=>void reload()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><RefreshCw className="h-4 w-4"/>Refresh</button></div>
      {rows.length===0?<SchoolEmptyState title="No escalations yet" description="Submitted items will appear here as they are created."/>:<div className="space-y-3">{rows.map(row=><article key={row.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0"><h3 className="font-semibold text-slate-900">{row.subject}</h3><p className="mt-1 text-xs text-slate-500">{row.category.replace(/_/g," ")} · {row.urgency} urgency · {new Date(row.created_at).toLocaleString()}</p></div><SchoolStatus value={row.status}/></div>
        <p className="text-sm text-slate-700 whitespace-pre-wrap">{row.summary}</p><div className="rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">Requested action</p><p className="mt-1 text-sm">{row.requested_action}</p></div>
        {row.director_response&&<div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3"><p className="text-xs font-semibold text-blue-800">Director response</p><p className="mt-1 text-sm text-blue-950 whitespace-pre-wrap">{row.director_response}</p></div>}
        {canReview&&row.status!=="resolved"&&<div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]"><select value={reviewActions[row.id]||"acknowledged"} onChange={e=>setReviewActions(old=>({...old,[row.id]:e.target.value}))} className="rounded-lg border p-2 text-sm"><option value="acknowledged">Acknowledge</option><option value="returned">Return for clarification</option><option value="resolved">Resolve</option></select><textarea rows={2} value={responseDrafts[row.id]||""} onChange={e=>setResponseDrafts(old=>({...old,[row.id]:e.target.value}))} placeholder="Response / next steps (required when returning)" className="rounded-lg border p-2 text-sm"/><button disabled={busy} onClick={()=>void review(row)} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">Update</button></div>}
      </article>)}</div>}
    </SchoolPanel>
    <p className="text-xs text-slate-500">Notifications are not yet connected in this increment; users can refresh to see updates. Status changes and responses are persisted by the protected RPC workflow.</p>
  </div>;
}

export function ViceDirectorStudentOversight({students,sections,attendanceSessions,attendanceRecords,behaviorReports,assessments,canAttendance,canSupport,canAcademic}:{students:any[];sections:any[];attendanceSessions:any[];attendanceRecords:any[];behaviorReports:any[];assessments:any[];canAttendance:boolean;canSupport:boolean;canAcademic:boolean}) {
  const sectionMap=useMemo(()=>Object.fromEntries(sections.map(s=>[s.id,s])),[sections]);
  const studentIds=new Set(students.map(s=>s.id));
  const sessionMap=useMemo(()=>Object.fromEntries(attendanceSessions.map(s=>[s.id,s])),[attendanceSessions]);
  const scopedAttendance=attendanceRecords.filter(r=>studentIds.has(r.student_membership_id));
  const absenceRecords=scopedAttendance.filter(r=>["absent","excused","late"].includes(String(r.attendance_status).toLowerCase()));
  const support=behaviorReports.filter(r=>studentIds.has(r.student_membership_id));
  const gradeGroups=students.reduce((acc,s)=>{const k=s.grade_label||"Unassigned";acc[k]=(acc[k]||0)+1;return acc;},{} as Record<string,number>);
  const absentNames=students.filter(s=>scopedAttendance.some(r=>r.student_membership_id===s.id&&["absent","late"].includes(String(r.attendance_status).toLowerCase()))).slice(0,40);
  return <div className="space-y-5">
    <SchoolPageHeading title="Student oversight" description="Read-only division-level student monitoring using existing permitted records. Student account, enrollment and official result controls remain with the Division Director."/>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SchoolPanel title="Students in scope"><div className="text-2xl font-semibold">{students.length}</div><p className="text-xs text-slate-500">Active students in your division</p></SchoolPanel><SchoolPanel title="Grade distribution"><div className="space-y-1 text-sm">{Object.entries(gradeGroups).map(([grade,count])=><div key={grade} className="flex justify-between"><span>{grade}</span><b>{count as number}</b></div>)}</div></SchoolPanel>{canAttendance&&<SchoolPanel title="Attendance follow-up"><div className="text-2xl font-semibold">{absenceRecords.length}</div><p className="text-xs text-slate-500">Absent, excused or late records in loaded attendance</p></SchoolPanel>}{canSupport&&<SchoolPanel title="Support records"><div className="text-2xl font-semibold">{support.length}</div><p className="text-xs text-slate-500">Visible behavior/support records</p></SchoolPanel>}{canAcademic&&<SchoolPanel title="Assessment records"><div className="text-2xl font-semibold">{assessments.length}</div><p className="text-xs text-slate-500">Visible assessment records</p></SchoolPanel>}</div>
    <SchoolPanel title="Attendance follow-up list" description="Students with attendance records flagged absent or late in the currently loaded sessions."><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2">Student</th><th>Grade</th><th>Section</th><th>Records</th></tr></thead><tbody className="divide-y">{absentNames.map(s=><tr key={s.id}><td className="py-2 font-medium">{s.school_username||"Student"}</td><td>{s.grade_label||"—"}</td><td>{sectionMap[s.section_id]?.section_name||"—"}</td><td>{scopedAttendance.filter(r=>r.student_membership_id===s.id&&["absent","late"].includes(String(r.attendance_status).toLowerCase())).length}</td></tr>)}</tbody></table>{absentNames.length===0&&<p className="py-4 text-sm text-slate-500">No absence or lateness records in the currently loaded attendance data.</p>}</div></SchoolPanel>
    <SchoolPanel title="Student support monitoring" description="Read-only list of support/behavior records available to your appointment. Follow-up action must use the guarded Student Support workflow.">{canSupport?support.slice(0,50).map(r=><div key={r.id} className="flex items-center justify-between border-b py-2 text-sm"><span>{students.find(s=>s.id===r.student_membership_id)?.school_username||"Student"} · {r.report_type}</span><SchoolStatus value={r.status}/></div>):<SchoolEmptyState title="Not authorized" description="Student-support indicators are hidden because your appointment does not grant access."/>}</SchoolPanel>
    <SchoolPanel title="Authority and privacy"><p className="text-sm leading-6 text-slate-600">This page does not expose account credentials, change enrollment, publish results, or perform disciplinary decisions. It shows only active students and records already loaded through existing school permissions and division scope. Student details are intentionally minimized to school usernames and class context.</p></SchoolPanel>
  </div>;
}
