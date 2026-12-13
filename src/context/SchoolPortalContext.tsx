import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/context/UserContext";

// "admin" is retained only to read and migrate legacy memberships; new assignments are blocked.
export type SchoolRole = "manager" | "admin" | "teacher" | "finance" | "parent" | "student";

export type SchoolMembership = {
  id: string;
  school_id: string;
  user_id: string;
  school_role: SchoolRole;
  status: string;
  grade_label: string | null;
  section_id: string | null;
  student_number: number | null;
  school_username: string | null;
  age_at_enrollment: number | null;
  question_submission_suspended: boolean;
  question_submission_suspension_reason: string | null;
  created_at: string;
  school: {
    id: string;
    name: string;
    school_code: string;
  };
};

type SchoolPortalContextValue = {
  memberships: SchoolMembership[];
  activeMembership: SchoolMembership | null;
  activeSchool: SchoolMembership["school"] | null;
  loading: boolean;
  error: string | null;
  switchSchool: (membershipId: string) => void;
  refresh: () => Promise<void>;
};

const SchoolPortalContext = createContext<SchoolPortalContextValue | null>(null);

export function SchoolPortalProvider({ children }: { children: React.ReactNode }) {
  const { user } = useUser();
  const [memberships, setMemberships] = useState<SchoolMembership[]>([]);
  const [activeMembershipId, setActiveMembershipId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // A false loading flag from the previous (logged-out or different-user)
  // session must never be treated as proof that this user's memberships loaded.
  const [resolvedForUserId, setResolvedForUserId] = useState<string | null>(null);
  const refreshSequence = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++refreshSequence.current;
    const requestedUserId = user?.id ?? null;
    const requestedUserRole = user?.role ?? null;

    if (!requestedUserId) {
      setMemberships([]);
      setActiveMembershipId(null);
      setLoading(false);
      setError(null);
      setResolvedForUserId(null);
      return;
    }

    setLoading(true);
    setResolvedForUserId(null);
    setError(null);

    try {
      const db = supabase as any;
      const { data: membershipRows, error: membershipError } = await db
        .from("school_memberships")
        .select("id,school_id,user_id,school_role,status,grade_label,section_id,student_number,school_username,age_at_enrollment,question_submission_suspended,question_submission_suspension_reason,created_at")
        .eq("user_id", requestedUserId)
        .eq("status", "active")
        .order("created_at", { ascending: true });

      if (refreshSequence.current !== requestId) return;

      if (membershipError) {
        setMemberships([]);
        setActiveMembershipId(null);
        setError("School information could not be loaded.");
        setResolvedForUserId(requestedUserId);
        setLoading(false);
        return;
      }

      const rows = (membershipRows ?? []) as Omit<SchoolMembership, "school">[];
      if (!rows.length) {
        setMemberships([]);
        setActiveMembershipId(null);
        setResolvedForUserId(requestedUserId);
        setLoading(false);
        return;
      }

      const schoolIds = [...new Set(rows.map((row) => row.school_id))];
      const { data: schoolRows, error: schoolError } = await db
        .from("schools")
        .select("id,name,school_code")
        .in("id", schoolIds);

      if (refreshSequence.current !== requestId) return;

      if (schoolError) {
        setMemberships([]);
        setActiveMembershipId(null);
        setError("School details could not be loaded.");
        setResolvedForUserId(requestedUserId);
        setLoading(false);
        return;
      }

      const schoolMap = new Map((schoolRows ?? []).map((school: SchoolMembership["school"]) => [school.id, school]));
      const nextMemberships = rows
        .map((row) => {
          const school = schoolMap.get(row.school_id);
          return school ? ({ ...row, school } as SchoolMembership) : null;
        })
        .filter((row): row is SchoolMembership => Boolean(row));

      setMemberships(nextMemberships);
      setActiveMembershipId((current) => {
        if (current && nextMemberships.some((membership) => membership.id === current)) return current;
        return nextMemberships.find((membership) => membership.school_role === requestedUserRole)?.id
          ?? nextMemberships[0]?.id
          ?? null;
      });
      setResolvedForUserId(requestedUserId);
      setLoading(false);
    } catch (loadError) {
      if (refreshSequence.current !== requestId) return;
      console.error("School membership refresh failed:", loadError);
      setMemberships([]);
      setActiveMembershipId(null);
      setError("School information could not be loaded.");
      setResolvedForUserId(requestedUserId);
      setLoading(false);
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    void refresh();
    return () => {
      // Ignore any in-flight response after the authenticated identity changes.
      refreshSequence.current += 1;
    };
  }, [refresh]);

  // Derive readiness from the identity as well as the request flag. This flips
  // to loading on the render where a new user appears, before the effect starts.
  const isResolvedForCurrentUser = resolvedForUserId === (user?.id ?? null);
  // Do not expose the previous account's memberships while a new identity is
  // loading, even to consumers that render before checking the loading flag.
  const membershipsForCurrentUser = isResolvedForCurrentUser ? memberships : [];
  const activeMembership = useMemo(
    () => membershipsForCurrentUser.find((membership) => membership.id === activeMembershipId) ?? null,
    [membershipsForCurrentUser, activeMembershipId],
  );
  const membershipsLoading = loading || !isResolvedForCurrentUser;

  const value = useMemo<SchoolPortalContextValue>(() => ({
    memberships: membershipsForCurrentUser,
    activeMembership,
    activeSchool: activeMembership?.school ?? null,
    loading: membershipsLoading,
    error,
    switchSchool: setActiveMembershipId,
    refresh,
  }), [membershipsForCurrentUser, activeMembership, membershipsLoading, error, refresh]);

  return <SchoolPortalContext.Provider value={value}>{children}</SchoolPortalContext.Provider>;
}

export function useSchoolPortal() {
  const context = useContext(SchoolPortalContext);
  if (!context) throw new Error("useSchoolPortal must be used inside SchoolPortalProvider");
  return context;
}
