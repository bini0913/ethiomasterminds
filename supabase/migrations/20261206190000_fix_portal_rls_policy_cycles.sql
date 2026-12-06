-- Repair legacy RLS references and break the quizzes <-> quiz_assignments policy cycle.
-- All helpers are SECURITY DEFINER, scoped to auth.uid(), and return only booleans.
-- This preserves the existing access rules without granting clients direct access
-- to the broader is_teacher_of_student relationship oracle.

CREATE OR REPLACE FUNCTION public.teacher_can_view_class_student_profile(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.classes c
      JOIN public.class_students cs ON cs.class_id = c.id
      WHERE c.teacher_id = auth.uid()
        AND cs.student_id = p_student_id
    );
$$;

REVOKE ALL ON FUNCTION public.teacher_can_view_class_student_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_can_view_class_student_profile(uuid) TO authenticated;

DROP POLICY IF EXISTS "Teachers can view students in their classes" ON public.profiles;
CREATE POLICY "Teachers can view students in their classes"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.teacher_can_view_class_student_profile(id));

DROP POLICY IF EXISTS "Teachers can view student topic progress" ON public.topic_progress;
CREATE POLICY "Teachers can view student topic progress"
ON public.topic_progress
FOR SELECT
TO authenticated
USING (
  public.teacher_can_view_class_student_profile(user_id)
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
);

CREATE OR REPLACE FUNCTION public.student_can_view_teacher_announcement(p_teacher_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.class_students cs
      JOIN public.classes c ON c.id = cs.class_id
      WHERE cs.student_id = auth.uid()
        AND c.teacher_id = p_teacher_id
    );
$$;

REVOKE ALL ON FUNCTION public.student_can_view_teacher_announcement(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.student_can_view_teacher_announcement(uuid) TO authenticated;

DROP POLICY IF EXISTS "users view targeted announcements" ON public.announcements;
CREATE POLICY "users view targeted announcements"
ON public.announcements
FOR SELECT
TO authenticated
USING (
  author_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
  OR public._is_extreme_admin()
  OR target_type = 'all'
  OR (
    target_type = 'students'
    AND public.has_role(auth.uid(), 'student'::public.app_role)
    AND public.student_can_view_teacher_announcement(author_id)
  )
  OR (
    target_type = 'teachers'
    AND public.has_role(auth.uid(), 'teacher'::public.app_role)
  )
  OR target_id = auth.uid()
  OR (
    target_type = 'class'
    AND public.is_student_in_class(auth.uid(), target_id)
  )
);

-- These helpers bypass RLS internally (table owner is postgres), preventing
-- reciprocal policy evaluation while still checking only the current user.
CREATE OR REPLACE FUNCTION public.teacher_owns_quiz(p_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.quizzes q
      WHERE q.id = p_quiz_id
        AND q.created_by = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.teacher_owns_quiz(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.teacher_owns_quiz(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.student_can_view_assigned_quiz(p_quiz_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.quiz_assignments qa
      LEFT JOIN public.class_students cs
        ON cs.class_id = qa.class_id
       AND cs.student_id = auth.uid()
      WHERE qa.quiz_id = p_quiz_id
        AND (
          qa.student_id = auth.uid()
          OR cs.student_id = auth.uid()
        )
    );
$$;

REVOKE ALL ON FUNCTION public.student_can_view_assigned_quiz(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_can_view_assigned_quiz(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "teachers manage owned quiz assignments" ON public.quiz_assignments;
CREATE POLICY "teachers manage owned quiz assignments"
ON public.quiz_assignments
FOR ALL
TO authenticated
USING (
  (
    assigned_by = auth.uid()
    AND (class_id IS NULL OR public.is_teacher_of_class(auth.uid(), class_id))
    AND public.teacher_owns_quiz(quiz_id)
  )
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
  OR public._is_extreme_admin()
)
WITH CHECK (
  (
    assigned_by = auth.uid()
    AND (class_id IS NULL OR public.is_teacher_of_class(auth.uid(), class_id))
    AND public.teacher_owns_quiz(quiz_id)
  )
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'manager'::public.app_role)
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
