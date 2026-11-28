import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, ClipboardCheck, Clock3, GraduationCap, RefreshCw, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState,
  SchoolMetric,
  SchoolPageHeading,
  SchoolPanel,
  SchoolSecondaryButton,
} from "@/components/school/SchoolPortalPrimitives";

type AcademicTerm = {
  id: string;
  name: string;
  term_number: number | null;
  starts_on: string;
  ends_on: string;
};

type TeacherPerformanceRow = {
  teacher_membership_id: string;
  teacher_name: string | null;
  school_username: string | null;
  assignment_count: number;
  assigned_section_count: number;
  assigned_subject_count: number;
  assigned_sections: string[];
  subjects: string[];
  assessments_created: number;
  assessments_approved: number;
  assessments_pending: number;
  assessments_rejected: number;
  marks_entered: number;
  marks_approved: number;
  marks_pending: number;
  marks_rejected: number;
  published_result_count: number;
  published_average_score: number | null;
  last_assessment_at: string | null;
  last_mark_at: string | null;
};

export default function AcademicDirectorTeacherPerformance({ schoolId }: { schoolId?: string }) {
  const db = supabase as any;
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [termId, setTermId] = useState("");
  const [rows, setRows] = useState<TeacherPerformanceRow[]>([]);
  const [search, setSearch] = useState("");
  const [loadingTerms, setLoadingTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadTerms = async () => {
      if (!schoolId) return;
      setLoadingTerms(true);
      const { data, error: queryError } = await db.from("school_terms")
        .select("id,name,term_number,starts_on,ends_on")
        .eq("school_id", schoolId)
        .order("starts_on", { ascending: false });
      if (cancelled) return;
      if (queryError) {
        setError(queryError.message || "Academic terms could not be loaded.");
      } else {
        const available = (data ?? []) as AcademicTerm[];
        setTerms(available);
        setTermId((current) => current || available[0]?.id || "");
      }
      setLoadingTerms(false);
    };
    void loadTerms();
    return () => { cancelled = true; };
  }, [schoolId]);

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await db.rpc("school_academic_director_teacher_performance", {
      p_school_id: schoolId,
      p_term_id: termId || null,
    });
    if (rpcError) {
      setError(rpcError.message || "Teacher performance records could not be loaded.");
      setRows([]);
    } else {
      setRows((data ?? []) as TeacherPerformanceRow[]);
    }
    setLoading(false);
  }, [schoolId, termId]);

  useEffect(() => {
    if (schoolId && !loadingTerms && terms.length >= 0) void load();
  }, [schoolId, loadingTerms, termId, load]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((teacher) =>
      [teacher.teacher_name, teacher.school_username, ...(teacher.subjects || []), ...(teacher.assigned_sections || [])]
        .some((value) => String(value || "").toLowerCase().includes(needle)),
    );
  }, [rows, search]);

  const sum = (key: keyof TeacherPerformanceRow) =>
    rows.reduce((total, row) => total + Number(row[key] || 0), 0);
  const resultCount = sum("published_result_count");
  const average = resultCount
    ? rows.reduce((total, row) => total + Number(row.published_average_score || 0) * Number(row.published_result_count || 0), 0) / resultCount
    : null;
  const lastActivity = (teacher: TeacherPerformanceRow) => {
    const values = [teacher.last_assessment_at, teacher.last_mark_at].filter(Boolean) as string[];
    return values.length ? new Date(values.sort().at(-1)!).toLocaleDateString() : "No recorded activity";
  };

  return (
    <div className="space-y-5">
      <SchoolPageHeading
        title="Teacher academic performance"
        description="Review teaching assignments, assessment workflow, recorded marks and published student results across the whole school."
        action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading || !schoolId}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <label htmlFor="academic-director-teacher-term" className="mb-1 block text-xs font-medium text-slate-600">Academic term</label>
          <select
            id="academic-director-teacher-term"
            value={termId}
            onChange={(event) => setTermId(event.target.value)}
            disabled={loadingTerms || terms.length === 0}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="">All terms</option>
            {terms.map((term) => <option key={term.id} value={term.id}>{term.name || `Term ${term.term_number ?? ""}`}</option>)}
          </select>
        </div>
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            aria-label="Search teacher performance"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search teacher, subject or section"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm"
          />
        </div>
      </div>
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Active teachers" value={rows.length} detail="Includes teachers with no recorded activity" icon={Users} />
        <SchoolMetric label="Assessments created" value={sum("assessments_created").toLocaleString()} detail={`${sum("assessments_approved")} approved · ${sum("assessments_pending")} awaiting review`} icon={ClipboardCheck} />
        <SchoolMetric label="Marks recorded" value={sum("marks_entered").toLocaleString()} detail={`${sum("marks_approved")} approved · ${sum("marks_pending")} pending`} icon={CheckCircle2} />
        <SchoolMetric label="Published result average" value={average === null ? "—" : `${average.toFixed(2)}%`} detail={`${resultCount.toLocaleString()} published subject results`} icon={BookOpen} />
      </div>
      <SchoolPanel title={`Teacher oversight (${filtered.length})`} description="Metrics are attributed to the teacher membership that created an assessment or entered a mark. Published result averages are attributed through matching subject and section assignments.">
        {loading && <p className="py-3 text-sm text-slate-500">Loading teacher academic records…</p>}
        {!loading && filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-2">Teacher</th><th className="pb-2">Assignments</th><th className="pb-2">Subjects</th>
                <th className="pb-2">Assessments</th><th className="pb-2">Marks entered</th><th className="pb-2">Published results</th>
                <th className="pb-2">Average</th><th className="pb-2">Rejected</th><th className="pb-2">Last activity</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((teacher) => (
                  <tr key={teacher.teacher_membership_id}>
                    <td className="py-3 font-medium text-slate-900">{teacher.teacher_name || "Teacher"}<span className="block text-xs font-normal text-slate-500">{teacher.school_username || "—"}</span></td>
                    <td className="py-3 tabular-nums">{teacher.assignment_count}<span className="block text-xs text-slate-500">{teacher.assigned_section_count} sections</span></td>
                    <td className="py-3"><span>{teacher.subjects?.join(", ") || "—"}</span><span className="block text-xs text-slate-500">{teacher.assigned_subject_count} subjects</span></td>
                    <td className="py-3 tabular-nums">{teacher.assessments_created}<span className="block text-xs text-slate-500">{teacher.assessments_approved} approved · {teacher.assessments_pending} pending</span></td>
                    <td className="py-3 tabular-nums">{teacher.marks_entered}<span className="block text-xs text-slate-500">{teacher.marks_approved} approved · {teacher.marks_pending} pending</span></td>
                    <td className="py-3 tabular-nums">{teacher.published_result_count.toLocaleString()}</td>
                    <td className="py-3 tabular-nums">{teacher.published_average_score == null ? "—" : `${Number(teacher.published_average_score).toFixed(2)}%`}</td>
                    <td className="py-3 tabular-nums">{teacher.assessments_rejected + teacher.marks_rejected}</td>
                    <td className="py-3 text-xs text-slate-500">{lastActivity(teacher)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !loading ? <SchoolEmptyState title="No teacher records found" description={rows.length ? "No teachers match this search." : "Active teacher memberships will appear when they exist in this school."} /> : null}
      </SchoolPanel>
      <SchoolPanel title="Interpretation and fairness" description="Use these indicators to guide academic follow-up, not as an automatic teacher ranking.">
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
          <li>Assessment and mark counts reflect recorded workflow activity, not teaching quality by themselves.</li>
          <li>Published averages are based only on published school term results linked to the teacher's assigned subject and section.</li>
          <li>Different subjects, grades, class sizes and assessment loads are not directly comparable; review context before evaluating teachers.</li>
          <li>Draft, submitted and rejected records remain visible as workflow status counts; private teacher notes and student answer content are not exposed.</li>
        </ul>
      </SchoolPanel>
    </div>
  );
}
