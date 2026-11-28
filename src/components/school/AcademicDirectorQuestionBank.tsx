import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, FileQuestion, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState,
  SchoolMetric,
  SchoolPageHeading,
  SchoolPanel,
  SchoolStatus,
  SchoolSecondaryButton,
  schoolInputClass,
  schoolSelectClass,
} from "@/components/school/SchoolPortalPrimitives";

type QuestionSet = {
  quiz_id: string;
  title: string;
  subject_name: string | null;
  grade_label: string | null;
  section_id: string | null;
  review_status: string;
  teacher_name: string;
  created_at: string | null;
  question_count: number;
  question_type_counts: Record<string, number>;
  difficulty_counts: Record<string, number>;
};

const statusLabel: Record<string, string> = {
  approved: "Approved",
  pending: "Pending review",
  rejected: "Returned",
  unreviewed: "Not submitted",
};

const prettyCount = (value: Record<string, number>) =>
  Object.entries(value || {}).sort((a, b) => b[1] - a[1])
    .map(([key, count]) => key.replaceAll("_", " ") + ": " + count).join(" · ") || "Not specified";

export default function AcademicDirectorQuestionBank({ schoolId }: { schoolId?: string }) {
  const db = supabase as any;
  const [sets, setSets] = useState<QuestionSet[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    if (!schoolId) {
      setSets([]);
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: rpcError } = await db.rpc("school_academic_director_question_bank", {
      p_school_id: schoolId,
    });
    if (rpcError) {
      setError(rpcError.message || "Question bank records could not be loaded.");
      setSets([]);
    } else {
      setSets((data ?? []) as QuestionSet[]);
    }
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    total: sets.length,
    approved: sets.filter((item) => item.review_status === "approved").length,
    pending: sets.filter((item) => item.review_status === "pending").length,
    questions: sets.reduce((sum, item) => sum + Number(item.question_count || 0), 0),
  }), [sets]);

  const filtered = useMemo(() => sets.filter((item) =>
    (status === "all" || item.review_status === status)
    && (!search || [item.title, item.subject_name, item.grade_label, item.teacher_name]
      .some((value) => (value || "").toLowerCase().includes(search.toLowerCase())))
  ), [sets, status, search]);

  return (
    <div className="space-y-6">
      <SchoolPageHeading
        title="Question Bank Oversight"
        description="Review school quiz-set coverage, approval status and question composition across grades and subjects."
        actions={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>}
      />
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Quiz sets" value={counts.total} detail="School-submitted sets" icon={ClipboardList} />
        <SchoolMetric label="Approved sets" value={counts.approved} detail="Available for authorized use" icon={ShieldCheck} />
        <SchoolMetric label="Pending review" value={counts.pending} detail="Awaiting academic review" icon={FileQuestion} />
        <SchoolMetric label="Questions indexed" value={counts.questions} detail="Across listed school quiz sets" icon={ClipboardList} />
      </div>
      <SchoolPanel title="School question sets" description="Question prompts and answer keys are not exposed in this oversight view.">
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input aria-label="Search question sets" className={schoolInputClass + " pl-9"} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title, subject, grade or teacher" />
          </div>
          <select aria-label="Filter by review status" className={schoolSelectClass} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All review statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending review</option>
            <option value="rejected">Returned</option>
            <option value="unreviewed">Not submitted</option>
          </select>
        </div>
        {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading school question sets…</p>
          : filtered.length === 0 ? <SchoolEmptyState title="No matching question sets" description="Submitted school quiz sets will appear here with their review status and question composition." />
            : <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-3">Quiz set</th><th className="px-3 py-3">Grade / subject</th><th className="px-3 py-3">Teacher</th><th className="px-3 py-3">Questions</th><th className="px-3 py-3">Review</th>
                </tr></thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.quiz_id} className="border-b border-slate-100 align-top">
                      <td className="px-3 py-3"><p className="font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.created_at ? new Date(item.created_at).toLocaleDateString() : "Date unavailable"}</p></td>
                      <td className="px-3 py-3"><p className="font-medium text-slate-800">{item.grade_label || "Grade not specified"}</p><p className="text-xs text-slate-500">{item.subject_name || "Subject not specified"}</p></td>
                      <td className="px-3 py-3 text-slate-700">{item.teacher_name || "School teacher"}</td>
                      <td className="px-3 py-3"><p className="font-semibold tabular-nums text-slate-900">{item.question_count}</p><p className="mt-1 max-w-xs text-xs text-slate-500">{prettyCount(item.question_type_counts)}</p><p className="mt-1 max-w-xs text-xs text-slate-500">{prettyCount(item.difficulty_counts)}</p></td>
                      <td className="px-3 py-3"><SchoolStatus status={item.review_status} label={statusLabel[item.review_status] || item.review_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
      </SchoolPanel>
      <p className="text-xs leading-5 text-slate-500">This is an oversight and inventory view, not an automatic quality score. Question counts may include repeated questions across different sets. Approval remains governed by the existing school content-review workflow.</p>
    </div>
  );
}
