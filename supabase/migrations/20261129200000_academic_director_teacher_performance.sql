-- Academic Director Part 3: read-only, term-filtered teacher academic oversight.
-- Counts are attributed to the teacher membership recorded by the assessment/mark workflow.
-- Published outcomes are joined through matching subject and section assignments only.

BEGIN;

CREATE OR REPLACE FUNCTION public.school_academic_director_teacher_performance(
  p_school_id uuid,
  p_term_id uuid DEFAULT NULL
)
RETURNS TABLE (
  teacher_membership_id uuid,
  teacher_name text,
  school_username text,
  assignment_count bigint,
  assigned_section_count bigint,
  assigned_subject_count bigint,
  assigned_sections text[],
  subjects text[],
  assessments_created bigint,
  assessments_approved bigint,
  assessments_pending bigint,
  assessments_rejected bigint,
  marks_entered bigint,
  marks_approved bigint,
  marks_pending bigint,
  marks_rejected bigint,
  published_result_count bigint,
  published_average_score numeric,
  last_assessment_at timestamptz,
  last_mark_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Authentication required';
  END IF;

  IF p_school_id IS NULL THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'A school is required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.school_role = 'teacher'
      AND leader.status = 'active'
      AND appointment.permissions @> ARRAY['view_staff', 'review_results']::text[]
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'An active Academic Director appointment with staff and results visibility is required';
  END IF;

  IF p_term_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.school_terms term
    WHERE term.id = p_term_id
      AND term.school_id = p_school_id
  ) THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'The selected term does not belong to this school';
  END IF;

  RETURN QUERY
  WITH teachers AS (
    SELECT membership.id, membership.user_id, membership.school_username
    FROM public.school_memberships membership
    WHERE membership.school_id = p_school_id
      AND membership.school_role = 'teacher'
      AND membership.status = 'active'
  ),
  assignments AS (
    SELECT
      assignment.teacher_membership_id,
      COUNT(*)::bigint AS assignment_count,
      COUNT(DISTINCT assignment.section_id)::bigint AS assigned_section_count,
      COUNT(DISTINCT assignment.subject_name) FILTER (WHERE assignment.assignment_kind = 'subject')::bigint AS assigned_subject_count,
      COALESCE(
        array_agg(DISTINCT section.grade_label || ' · ' || section.section_name)
          FILTER (WHERE section.id IS NOT NULL),
        ARRAY[]::text[]
      ) AS assigned_sections,
      COALESCE(
        array_agg(DISTINCT assignment.subject_name)
          FILTER (WHERE assignment.assignment_kind = 'subject'),
        ARRAY[]::text[]
      ) AS subjects
    FROM public.school_teacher_assignments assignment
    JOIN public.school_sections section
      ON section.id = assignment.section_id
     AND section.school_id = assignment.school_id
    WHERE assignment.school_id = p_school_id
    GROUP BY assignment.teacher_membership_id
  ),
  assessment_activity AS (
    SELECT
      assessment.created_by_membership_id AS teacher_membership_id,
      COUNT(*)::bigint AS assessments_created,
      COUNT(*) FILTER (WHERE assessment.status IN ('approved', 'published'))::bigint AS assessments_approved,
      COUNT(*) FILTER (WHERE assessment.status IN ('draft', 'submitted'))::bigint AS assessments_pending,
      COUNT(*) FILTER (WHERE assessment.status = 'rejected')::bigint AS assessments_rejected,
      MAX(assessment.created_at) AS last_assessment_at
    FROM public.school_assessments assessment
    WHERE assessment.school_id = p_school_id
      AND (p_term_id IS NULL OR assessment.term_id = p_term_id)
    GROUP BY assessment.created_by_membership_id
  ),
  mark_activity AS (
    SELECT
      mark.entered_by_membership_id AS teacher_membership_id,
      COUNT(*)::bigint AS marks_entered,
      COUNT(*) FILTER (WHERE mark.status = 'approved')::bigint AS marks_approved,
      COUNT(*) FILTER (WHERE mark.status IN ('draft', 'submitted'))::bigint AS marks_pending,
      COUNT(*) FILTER (WHERE mark.status = 'rejected')::bigint AS marks_rejected,
      MAX(mark.updated_at) AS last_mark_at
    FROM public.school_student_marks mark
    JOIN public.school_assessments assessment
      ON assessment.id = mark.assessment_id
     AND assessment.school_id = mark.school_id
    WHERE mark.school_id = p_school_id
      AND (p_term_id IS NULL OR assessment.term_id = p_term_id)
    GROUP BY mark.entered_by_membership_id
  ),
  published_outcomes AS (
    SELECT
      assignment.teacher_membership_id,
      COUNT(DISTINCT result.id)::bigint AS published_result_count,
      ROUND(AVG(result.average_score), 2) AS published_average_score
    FROM public.school_teacher_assignments assignment
    JOIN public.school_term_results result
      ON result.school_id = assignment.school_id
     AND result.section_id = assignment.section_id
     AND result.subject_name = assignment.subject_name
     AND result.status = 'published'
    WHERE assignment.school_id = p_school_id
      AND assignment.assignment_kind = 'subject'
      AND (p_term_id IS NULL OR result.term_id = p_term_id)
    GROUP BY assignment.teacher_membership_id
  )
  SELECT
    teacher.id,
    COALESCE(profile.name, teacher.school_username, 'Teacher')::text,
    teacher.school_username,
    COALESCE(assignments.assignment_count, 0),
    COALESCE(assignments.assigned_section_count, 0),
    COALESCE(assignments.assigned_subject_count, 0),
    COALESCE(assignments.assigned_sections, ARRAY[]::text[]),
    COALESCE(assignments.subjects, ARRAY[]::text[]),
    COALESCE(assessment_activity.assessments_created, 0),
    COALESCE(assessment_activity.assessments_approved, 0),
    COALESCE(assessment_activity.assessments_pending, 0),
    COALESCE(assessment_activity.assessments_rejected, 0),
    COALESCE(mark_activity.marks_entered, 0),
    COALESCE(mark_activity.marks_approved, 0),
    COALESCE(mark_activity.marks_pending, 0),
    COALESCE(mark_activity.marks_rejected, 0),
    COALESCE(published_outcomes.published_result_count, 0),
    published_outcomes.published_average_score,
    assessment_activity.last_assessment_at,
    mark_activity.last_mark_at
  FROM teachers teacher
  LEFT JOIN public.profiles profile ON profile.id = teacher.user_id
  LEFT JOIN assignments ON assignments.teacher_membership_id = teacher.id
  LEFT JOIN assessment_activity ON assessment_activity.teacher_membership_id = teacher.id
  LEFT JOIN mark_activity ON mark_activity.teacher_membership_id = teacher.id
  LEFT JOIN published_outcomes ON published_outcomes.teacher_membership_id = teacher.id
  ORDER BY COALESCE(profile.name, teacher.school_username, 'Teacher'), teacher.school_username;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_academic_director_teacher_performance(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_teacher_performance(uuid, uuid) TO authenticated;

COMMIT;
