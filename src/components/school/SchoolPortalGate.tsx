import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { SchoolRole, useSchoolPortal } from "@/context/SchoolPortalContext";
import { supabase } from "@/integrations/supabase/client";

type LeadershipCheck = "idle" | "checking" | "none" | "assigned" | "error";

export default function SchoolPortalGate({
  role,
  children,
  fallback,
}: {
  role: SchoolRole;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { memberships, activeMembership, loading, error, switchSchool } = useSchoolPortal();
  const [leadershipCheck, setLeadershipCheck] = useState<LeadershipCheck>("idle");
  const matchingMembership = activeMembership?.school_role === role
    ? activeMembership
    : memberships.find((membership) => membership.school_role === role) ?? null;

  useEffect(() => {
    if (matchingMembership && activeMembership?.id !== matchingMembership.id) {
      switchSchool(matchingMembership.id);
    }
  }, [matchingMembership?.id, activeMembership?.id, switchSchool]);

  // A teacher membership with an active leadership appointment belongs to the
  // Leadership workspace. HR Directors retain their explicit Finance Operations
  // link and can switch to that school-scoped workspace when needed.
  useEffect(() => {
    if (loading) return;
    if (role !== "teacher") {
      setLeadershipCheck("none");
      return;
    }

    const membershipIds = memberships
      .filter((membership) => membership.status === "active")
      .map((membership) => membership.id);
    if (!membershipIds.length) {
      setLeadershipCheck("none");
      return;
    }

    let cancelled = false;
    const verifyLeadership = async () => {
      setLeadershipCheck("checking");
      const { data, error: queryError } = await (supabase as any)
        .rpc("school_get_my_active_leadership_appointments");

      if (cancelled) return;
      if (queryError) {
        setLeadershipCheck("error");
        return;
      }
      const hasLeadershipAppointment = (data ?? []).some((appointment: { membership_id: string }) =>
        membershipIds.includes(appointment.membership_id)
      );
      setLeadershipCheck(hasLeadershipAppointment ? "assigned" : "none");
    };

    void verifyLeadership();
    return () => { cancelled = true; };
  }, [loading, memberships, role]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-5">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
          <p className="mt-3 text-sm text-slate-500">Loading school workspace…</p>
        </div>
      </div>
    );
  }

  const activeStudentMemberships = memberships.filter((membership) => membership.school_role === "student" && membership.status === "active");

  if (error) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-xl rounded-lg border border-red-200 bg-white p-5 text-sm text-red-700">
        <p>{error}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-50">Retry school access check</button>
      </div>
    );
  }

  if (role === "student" && activeStudentMemberships.length > 1) {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-xl rounded-lg border border-amber-200 bg-white p-5 text-sm text-amber-800">
        <p className="font-semibold">Your school account needs verification.</p>
        <p className="mt-2">More than one active school membership is attached to this student account. Access is paused so school records are not mixed. Please contact your School Manager.</p>
      </div>
    );
  }

  if (role === "teacher" && leadershipCheck === "assigned") {
    return <Navigate to="/school/admin" replace />;
  }

  if (role === "teacher" && leadershipCheck === "error") {
    return (
      <div role="alert" className="mx-auto mt-10 max-w-xl rounded-lg border border-red-200 bg-white p-5 text-sm text-red-700">
        <p>Your leadership assignment could not be verified. Access is paused until it can be checked. You can retry the check or contact the School Manager.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-md border border-red-200 px-3 py-2 text-sm font-semibold text-red-800 hover:bg-red-50">Retry leadership check</button>
      </div>
    );
  }

  if (role === "teacher" && leadershipCheck !== "none") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-5">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
          <p className="mt-3 text-sm text-slate-500">Verifying your single school workspace…</p>
        </div>
      </div>
    );
  }

  if (!matchingMembership) return <>{fallback ?? <Navigate to="/" replace />}</>;
  if (activeMembership?.id !== matchingMembership.id) return null;

  return <>{children}</>;
}
