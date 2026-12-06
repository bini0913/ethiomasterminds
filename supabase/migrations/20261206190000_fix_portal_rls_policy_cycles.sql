-- Reapply the scoped portal policies after later legacy migrations recreated them.
-- The shared scoped helpers were introduced in 20261206150000; reuse them rather
-- than creating parallel authorization logic.

DROP POLICY IF EXISTS "Teachers can view students in their classes" ON public.profiles;
CREATE POLICY "Teachers can view students in their classes"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.can_view_profile_scoped(id));

DROP POLICY IF EXISTS "Teachers can view student topic progress" ON public.topic_progress;
CREATE POLICY "Teachers can view student topic progress"
ON public.topic_progress
FOR SELECT
TO authenticated
USING (
  public.can_view_profile_scoped(user_id)
  OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
);

-- Keep the relationship check behind a narrow SECURITY DEFINER helper.
-- The revoked is_teacher_of_student oracle is not exposed to client roles.
CREATE OR REPLACE FUNCTION public.student_can_view_teacher_announcement(p_teacher_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      WHERE cs.student_id = (SELECT auth.uid())
        AND c.teacher_id = p_teacher_id
    );
$function$;

REVOKE ALL ON FUNCTION public.student_can_view_teacher_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_can_view_teacher_announcement(uuid) TO authenticated;

DROP POLICY IF EXISTS "users view targeted announcements" ON public.announcements;
CREATE POLICY "users view targeted announcements"
ON public.announcements
FOR SELECT
TO authenticated
USING (
  author_id = (SELECT auth.uid())
  OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
  OR public._is_extreme_admin()
  OR target_type = 'all'
  OR (
    target_type = 'students'
    AND public.has_role((SELECT auth.uid()), 'student'::public.app_role)
    AND public.student_can_view_teacher_announcement(author_id)
  )
  OR (
    target_type = 'teachers'
    AND public.has_role((SELECT auth.uid()), 'teacher'::public.app_role)
  )
  OR target_id = (SELECT auth.uid())
  OR (
    target_type = 'class'
    AND public.is_student_in_class((SELECT auth.uid()), target_id)
  )
);

-- SECURITY DEFINER reads assignments as the trusted function owner, avoiding
-- the reciprocal quizzes <-> quiz_assignments RLS policy evaluation.
CREATE OR REPLACE FUNCTION public.student_can_view_assigned_quiz(p_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.quiz_assignments qa
      LEFT JOIN public.class_students cs
        ON cs.class_id = qa.class_id
       AND cs.student_id = (SELECT auth.uid())
      WHERE qa.quiz_id = p_quiz_id
        AND (
          qa.student_id = (SELECT auth.uid())
          OR cs.student_id = (SELECT auth.uid())
        )
    );
$function$;

REVOKE ALL ON FUNCTION public.student_can_view_assigned_quiz(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_can_view_assigned_quiz(uuid) TO anon, authenticated;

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

DROP POLICY IF EXISTS "Students can view approved/assigned quizzes" ON public.quizzes;
CREATE POLICY "Students can view approved/assigned quizzes"
ON public.quizzes
FOR SELECT
TO public
USING (
  is_approved = true
  OR public.student_can_view_assigned_quiz(id)
);
