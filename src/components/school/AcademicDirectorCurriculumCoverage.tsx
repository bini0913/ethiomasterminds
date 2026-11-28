import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, CalendarClock, CheckCircle2, CircleHelp, Clock3, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState,
  SchoolMetric,
  SchoolPageHeading,
  SchoolPanel,
  SchoolSecondaryButton,
} from "@/components/school/SchoolPortalPrimitives";

type CoverageRow = {
  academic_year_id: string;
  academic_year_name: string;
  division_scope: string;
  grade_label: string;
  subject_name: string;
  unit_id: string;
  unit_code: string;
  unit_title: string;
  sequence_number: number;
  expected_start: string | null;
  expected_end: string | null;
  source_verification: string;
  section_id: string | null;
  section_name: string | null;
  progress_status: "planned" | "in_progress" | "taught" | "needs_support" | null;
  teacher_name: string | null;
  progress_updated_at: string | null;
};

const divisionNames: Record<string, string> = {
  kg: "KG",
  elementary: "Elementary",
  middle_school: "Middle School",
  high_school: "High School",
};

const statusNames: Record<string, string> = {
  planned: "Planned",
  in_progress: "In progress",
  taught: "Taught",
  needs_support: "Needs support",
  not_recorded: "Not recorded",
};

export default function AcademicDirectorCurriculumCoverage({ schoolId }: { schoolId?: string }) {
  const db = supabase as any;
  const [rows, setRows] = useState<CoverageRow[]>([]);
  const [search, setSearch] = useState("");
  const [division, setDivision] = useState("all");
  const [status, setStatus] = useState("all");
  const [year, setYear] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await db.rpc("school_academic_director_curriculum_coverage", {
      p_school_id: schoolId,
    });
    if (rpcError) {
      setRows([]);
      setError(rpcError.message || "Curriculum coverage could not be loaded.");
    } else {
      setRows((data ?? []) as CoverageRow[]);
    }
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  const years = useMemo(() => [...new Map(rows.map((row) => [row.academic_year_id, row.academic_year_name])).entries()], [rows]);
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      const rowStatus = row.progress_status || "not_recorded";
      if (division !== "all" && row.division_scope !== division) return false;
      if (status !== "all" && rowStatus !== status) return false;
      if (year !== "all" && row.academic_year_id !== year) return false;
      if (!needle) return true;
      return [row.grade_label, row.subject_name, row.unit_code, row.unit_title, row.section_name, row.teacher_name, row.academic_year_name]
        .some((value) => String(value || "").toLowerCase().includes(needle));
    });
  }, [rows, search, division, status, year]);

  const uniqueUnits = new Set(filtered.map((row) => row.unit_id)).size;
  const taught = filtered.filter((row) => row.progress_status === "taught").length;
  const inProgress = filtered.filter((row) => row.progress_status === "in_progress").length;
  const support = filtered.filter((row) => row.progress_status === "needs_support").length;
  const notRecorded = filtered.filter((row) => !row.progress_status).length;
  const overdue = filtered.filter((row) => row.expected_end && row.expected_end < new Date().toISOString().slice(0, 10) && row.progress_status !== "taught").length;

  return (
    <div className="space-y-5">
      <SchoolPageHeading
        title="Curriculum delivery and coverage"
        description="School-wide visibility into the school's own curriculum units and teacher-reported delivery status across mapped grades and sections."
        action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading || !schoolId}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>}
      />
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SchoolMetric label="Curriculum units" value={uniqueUnits} detail="Distinct active units in selected scope" icon={BookOpenCheck} />
        <SchoolMetric label="Taught records" value={taught} detail="Teacher-reported as taught" icon={CheckCircle2} />
        <SchoolMetric label="In progress" value={inProgress} detail="Delivery has started" icon={Clock3} />
        <SchoolMetric label="Needs support" value={support} detail="Requires academic follow-up" icon={CircleHelp} />
        <SchoolMetric label="Overdue / unrecorded" value={overdue + notRecorded} detail={`${overdue} overdue · ${notRecorded} without a progress record`} icon={CalendarClock} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input aria-label="Search curriculum coverage" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search grade, subject, unit or section" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm" />
        </div>
        <select aria-label="Filter division" value={division} onChange={(event) => setDivision(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">
          <option value="all">All divisions</option>
          {Object.entries(divisionNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="Filter delivery status" value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">
          <option value="all">All delivery statuses</option>
          {Object.entries(statusNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="Filter academic year" value={year} onChange={(event) => setYear(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">
          <option value="all">All academic years</option>
          {years.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </div>
      <SchoolPanel title={`Curriculum coverage records (${filtered.length})`} description="A unit appears once for each matching section. Missing progress is shown explicitly so that an unrecorded update is not mistaken for completed teaching.">
        {loading && <p className="py-3 text-sm text-slate-500">Loading curriculum coverage…</p>}
        {!loading && filtered.length === 0 && <SchoolEmptyState title="No curriculum coverage records" description={rows.length ? "No records match the selected filters." : "No active curriculum units are available for the school's mapped grades and academic years yet."} />}
        {!loading && filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-2">Division / grade</th><th className="pb-2">Subject / unit</th><th className="pb-2">Section</th><th className="pb-2">Expected end</th><th className="pb-2">Delivery status</th><th className="pb-2">Teacher</th><th className="pb-2">Source</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const currentStatus = row.progress_status || "not_recorded";
                  const isOverdue = Boolean(row.expected_end && row.expected_end < new Date().toISOString().slice(0, 10) && currentStatus !== "taught");
                  return <tr key={`${row.unit_id}-${row.section_id || "no-section"}`}>
                    <td className="py-3"><p className="font-medium text-slate-900">{divisionNames[row.division_scope] || row.division_scope}</p><p className="text-xs text-slate-500">{row.grade_label} · {row.academic_year_name}</p></td>
                    <td className="py-3"><p className="font-medium text-slate-900">{row.subject_name}</p><p className="text-xs text-slate-500">{row.unit_code} · {row.unit_title}</p></td>
                    <td className="py-3">{row.section_name || "No section configured"}</td>
                    <td className="py-3">{row.expected_end || "Not scheduled"}{isOverdue && <p className="text-xs font-medium text-amber-700">Past expected date</p>}</td>
                    <td className="py-3"><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{statusNames[currentStatus]}</span></td>
                    <td className="py-3">{row.teacher_name || "Not recorded"}</td>
                    <td className="py-3"><span className="text-xs text-slate-600">{row.source_verification === "verified_by_school" ? "School verified" : "Unverified source"}</span></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </SchoolPanel>
      <p className="text-xs text-slate-500">Coverage reflects teacher-reported unit delivery, not independently verified classroom observation or student mastery. “School verified” means the school recorded source verification; it is not an external certification.</p>
    </div>
  );
}
