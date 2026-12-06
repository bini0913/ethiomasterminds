-- Repair two legacy RLS policy paths that survived later privilege hardening.
-- Helpers bind relationship checks to auth.uid() and run as the table owner so
-- policies do not need client execution of the older arbitrary-ID oracle.

CREATE OR REPLACE FUNCTION public.can_view_profile_scoped(p_profile_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.school_can_view_profile(p_profile_id)
    OR EXISTS (
      SELECT 1
      FROM public.class_students AS class_student
      JOIN public.classes AS class_record
        ON class_record.id = class_student.class_id
      WHERE class_student.student_id = p_profile_id
        AND class_record.teacher_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.parent_links AS parent_link
      WHERE parent_link.student_id = p_profile_id
        AND parent_link.parent_id = auth.uid()
        AND parent_link.status = 'linked'
    )
  );
$function$;

REVOKE ALL ON FUNCTION public.can_view_profile_scoped(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_profile_scoped(uuid) TO authenticated;

-- Preserve the legacy teacher/student profile relationship without invoking
-- is_teacher_of_student(), whose direct client execution was intentionally revoked.
DROP POLICY IF EXISTS "Teachers can view students in their classes" ON public.profiles;
CREATE POLICY "Teachers can view students in their classes"
ON public.profiles
FOR SELECT TO authenticated
USING (public.can_view_profile_scoped(id));

CREATE OR REPLACE FUNCTION public.current_user_owns_quiz(p_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.quizzes AS quiz
    WHERE quiz.id = p_quiz_id
      AND quiz.created_by = auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.current_user_owns_quiz(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_owns_quiz(uuid) TO authenticated;

-- The previous ALL policy queried quizzes directly. During a quiz SELECT,
-- that policy could be evaluated through quiz_assignments and recurse back
-- into quizzes. The SECURITY DEFINER ownership helper breaks that cycle.
DROP POLICY IF EXISTS "teachers manage owned quiz assignments" ON public.quiz_assignments;
CREATE POLICY "teachers manage owned quiz assignments"
ON public.quiz_assignments
FOR ALL TO authenticated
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
