-- Repair two legacy RLS paths exposed by the isolated signed-in portal tests.
-- 1) Profiles: the old teacher visibility policy directly invoked the revoked
--    is_teacher_of_student relationship oracle. Replace it with one scoped
--    authorization helper that mirrors the permitted profile visibility paths.
-- 2) Quiz assignments: their ownership policy queried quizzes while the
--    quiz SELECT policy queried quiz_assignments, creating an RLS recursion.
--    Move the ownership lookup behind a narrowly scoped SECURITY DEFINER helper.

CREATE OR REPLACE FUNCTION public.can_view_profile_scoped(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND (
      (SELECT auth.uid()) = p_profile_id
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public._is_extreme_admin()
      OR EXISTS (
        SELECT 1
        FROM public.classes AS class_row
        JOIN public.class_students AS membership
          ON membership.class_id = class_row.id
        WHERE class_row.teacher_id = (SELECT auth.uid())
          AND membership.student_id = p_profile_id
      )
      OR public.school_can_view_profile(p_profile_id)
      OR EXISTS (
        SELECT 1
        FROM public.parent_links AS link
        WHERE link.parent_id = (SELECT auth.uid())
          AND link.student_id = p_profile_id
          AND link.status = 'linked'
      )
    );
$function$;

REVOKE ALL ON FUNCTION public.can_view_profile_scoped(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_profile_scoped(uuid) TO authenticated;

DROP POLICY IF EXISTS "Teachers can view students in their classes" ON public.profiles;
CREATE POLICY "Teachers can view students in their classes"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.can_view_profile_scoped(id));

-- This helper performs the ownership lookup as the trusted function owner, so
-- evaluating the quiz_assignments policy does not re-enter quizzes RLS.
CREATE OR REPLACE FUNCTION public.current_user_owns_quiz(p_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.quizzes AS quiz
      WHERE quiz.id = p_quiz_id
        AND quiz.created_by = (SELECT auth.uid())
    );
$function$;

REVOKE ALL ON FUNCTION public.current_user_owns_quiz(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_owns_quiz(uuid) TO authenticated;

DROP POLICY IF EXISTS "teachers manage owned quiz assignments" ON public.quiz_assignments;
CREATE POLICY "teachers manage owned quiz assignments"
  ON public.quiz_assignments
  FOR ALL
  TO authenticated
  USING (
    (
      assigned_by = (SELECT auth.uid())
      AND (class_id IS NULL OR public.is_teacher_of_class((SELECT auth.uid()), class_id))
      AND public.current_user_owns_quiz(quiz_id)
    )
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
    OR public._is_extreme_admin()
  )
  WITH CHECK (
    (
      assigned_by = (SELECT auth.uid())
      AND (class_id IS NULL OR public.is_teacher_of_class((SELECT auth.uid()), class_id))
      AND public.current_user_owns_quiz(quiz_id)
    )
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
    OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
    OR public._is_extreme_admin()
  );
