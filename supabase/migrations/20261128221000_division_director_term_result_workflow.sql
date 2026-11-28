-- Division Directors own the official term-result calculation and publication
-- workflow for their mapped grades. The calculation algorithm remains the existing
-- weighted assessment-category workflow; this migration only scopes authority and reads.
BEGIN;

ALTER TABLE public.school_term_results
  ADD COLUMN IF NOT EXISTS overall_average_score numeric(6,2)
    CHECK (overall_average_score BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS overall_rank_position integer
    CHECK (overall_rank_position > 0);

CREATE OR REPLACE FUNCTION public.school_can_view_term_result(p_result_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.school_term_results result
    JOIN public.school_memberships student ON student.id = result.student_membership_id
    WHERE result.id = p_result_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(result.school_id)
        OR EXISTS (
          SELECT 1
          FROM public.school_memberships director
          JOIN public.school_leadership_appointments appointment
            ON appointment.school_id = director.school_id
           AND appointment.membership_id = director.id
          JOIN public.school_division_grade_mappings mapping
            ON mapping.school_id = result.school_id
           AND mapping.division_scope = appointment.division_scope
           AND mapping.grade_label = result.grade_label
          WHERE director.user_id = auth.uid()
            AND director.school_id = result.school_id
            AND director.school_role = 'teacher'
            AND director.status = 'active'
            AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
            AND appointment.status = 'active'
            AND appointment.permissions @> ARRAY['review_results']::text[]
            AND appointment.start_date <= CURRENT_DATE
            AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
        )
        OR (
          result.status = 'published'
          AND student.user_id = auth.uid()
          AND student.status IN ('active', 'suspended')
        )
        OR (
          result.status = 'published'
          AND EXISTS (
            SELECT 1 FROM public.school_parent_student_links link
            JOIN public.school_memberships parent ON parent.id = link.parent_membership_id
            WHERE link.student_membership_id = student.id
              AND link.status = 'active'
              AND parent.user_id = auth.uid()
              AND parent.status = 'active'
          )
        )
        OR EXISTS (
          SELECT 1 FROM public.school_memberships teacher
          WHERE teacher.user_id = auth.uid()
            AND teacher.school_role = 'teacher'
            AND teacher.status = 'active'
            AND teacher.school_id = result.school_id
            AND public.school_can_teach_subject(result.school_id, result.section_id, result.subject_name)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.school_calculate_term_results(p_term_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school_id uuid;
  v_rows integer := 0;
  v_bad_weights integer;
  v_missing_config integer;
  v_pending_assessments integer;
  v_division_scope text;
BEGIN
  SELECT school_id INTO v_school_id FROM public.school_terms WHERE id = p_term_id;
  SELECT appointment.division_scope INTO v_division_scope
  FROM public.school_terms term
  JOIN public.school_memberships director
    ON director.school_id = term.school_id
   AND director.user_id = auth.uid()
   AND director.school_role = 'teacher'
   AND director.status = 'active'
  JOIN public.school_leadership_appointments appointment
    ON appointment.school_id = director.school_id
   AND appointment.membership_id = director.id
  WHERE term.id = p_term_id
    AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
    AND appointment.status = 'active'
            AND appointment.permissions @> ARRAY['review_results']::text[]
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ORDER BY appointment.created_at DESC
  LIMIT 1;

  IF v_school_id IS NULL OR (NOT public.school_is_admin(v_school_id) AND v_division_scope IS NULL) THEN
    RAISE EXCEPTION 'An active Division Director for this grade scope is required to calculate official term results';
  END IF;

  SELECT count(*) INTO v_pending_assessments
  FROM public.school_assessments assessment
  JOIN public.school_sections section
    ON section.id = assessment.section_id
   AND section.school_id = assessment.school_id
  WHERE assessment.school_id = v_school_id
    AND assessment.term_id = p_term_id
    AND assessment.status <> 'approved'
    AND (v_division_scope IS NULL OR EXISTS (
      SELECT 1 FROM public.school_division_grade_mappings mapping
      WHERE mapping.school_id = section.school_id
        AND mapping.division_scope = v_division_scope
        AND mapping.grade_label = section.grade_label
    ));
  IF v_pending_assessments > 0 THEN
    RAISE EXCEPTION 'Review or complete all % pending teacher assessment(s) in this division before calculating term results', v_pending_assessments;
  END IF;

  SELECT count(*) INTO v_bad_weights
  FROM (
    SELECT category.school_id, category.academic_year_id, category.grade_label
    FROM public.school_assessment_categories category
    WHERE category.school_id = v_school_id
      AND category.academic_year_id = (SELECT academic_year_id FROM public.school_terms WHERE id = p_term_id)
      AND (v_division_scope IS NULL OR EXISTS (
        SELECT 1 FROM public.school_division_grade_mappings mapping
        WHERE mapping.school_id = category.school_id
          AND mapping.division_scope = v_division_scope
          AND mapping.grade_label = category.grade_label
      ))
    GROUP BY category.school_id, category.academic_year_id, category.grade_label
    HAVING round(sum(category.weight_percent), 2) <> 100
  ) invalid;
  IF v_bad_weights > 0 THEN
    RAISE EXCEPTION 'Every configured grade grading scheme must total exactly 100 percent';
  END IF;

  SELECT count(*) INTO v_missing_config
  FROM public.school_sections section
  JOIN public.school_subjects subject
    ON subject.school_id = section.school_id
   AND subject.academic_year_id = section.academic_year_id
   AND subject.grade_label = section.grade_label
   AND subject.active = true
  WHERE section.school_id = v_school_id
    AND section.academic_year_id = (SELECT academic_year_id FROM public.school_terms WHERE id = p_term_id)
    AND (v_division_scope IS NULL OR EXISTS (
      SELECT 1 FROM public.school_division_grade_mappings mapping
      WHERE mapping.school_id = section.school_id
        AND mapping.division_scope = v_division_scope
        AND mapping.grade_label = section.grade_label
    ))
    AND NOT EXISTS (
      SELECT 1 FROM public.school_assessment_categories category
      WHERE category.school_id = section.school_id
        AND category.academic_year_id = (SELECT academic_year_id FROM public.school_terms WHERE id = p_term_id)
        AND category.grade_label = section.grade_label
    );
  IF v_missing_config > 0 THEN
    RAISE EXCEPTION 'Configure grading categories for every grade before calculating results';
  END IF;

  WITH student_subjects AS (
    SELECT DISTINCT
      student.id AS student_membership_id,
      section.id AS section_id,
      history.grade_label,
      subject.subject_name,
      p_term_id AS term_id,
      section.school_id
    FROM public.school_student_section_history history
    JOIN public.school_sections section
      ON section.id = history.section_id
     AND section.school_id = history.school_id
    JOIN public.school_memberships student
      ON student.id = history.student_membership_id
     AND student.school_id = history.school_id
     AND student.school_role = 'student'
    JOIN public.school_subjects subject
      ON subject.school_id = history.school_id
     AND subject.academic_year_id = section.academic_year_id
     AND subject.grade_label = history.grade_label
     AND subject.active = true
    JOIN public.school_terms term
      ON term.id = p_term_id
     AND term.school_id = history.school_id
    WHERE history.effective_from <= term.ends_on
      AND (history.effective_to IS NULL OR history.effective_to >= term.starts_on)
      AND section.academic_year_id = term.academic_year_id
      AND (v_division_scope IS NULL OR EXISTS (
        SELECT 1 FROM public.school_division_grade_mappings mapping
        WHERE mapping.school_id = section.school_id
          AND mapping.division_scope = v_division_scope
          AND mapping.grade_label = history.grade_label
      ))
  ),
  category_scores AS (
    SELECT
      subjects.student_membership_id,
      subjects.section_id,
      subjects.grade_label,
      subjects.subject_name,
      subjects.term_id,
      subjects.school_id,
      category.id AS category_id,
      category.weight_percent,
      sum(CASE WHEN mark.status = 'approved' THEN mark.score ELSE 0 END)
        / nullif(sum(assessment.max_score), 0) * 100 AS category_average,
      count(DISTINCT assessment.id) AS expected_assessments,
      count(DISTINCT mark.id) FILTER (WHERE mark.status = 'approved') AS approved_marks
    FROM student_subjects subjects
    JOIN public.school_assessments assessment
      ON assessment.school_id = subjects.school_id
     AND assessment.term_id = subjects.term_id
     AND assessment.section_id = subjects.section_id
     AND assessment.subject_name = subjects.subject_name
     AND assessment.status = 'approved'
    JOIN public.school_assessment_categories category
      ON category.id = assessment.category_id
    LEFT JOIN public.school_student_marks mark
      ON mark.assessment_id = assessment.id
     AND mark.student_membership_id = subjects.student_membership_id
    GROUP BY subjects.student_membership_id, subjects.section_id, subjects.grade_label,
             subjects.subject_name, subjects.term_id, subjects.school_id,
             category.id, category.weight_percent
  ),
  completed AS (
    SELECT
      subjects.student_membership_id,
      subjects.section_id,
      subjects.grade_label,
      subjects.subject_name,
      subjects.term_id,
      subjects.school_id,
      coalesce(sum(scores.category_average * scores.weight_percent / 100), 0) AS weighted_average,
      count(DISTINCT scores.category_id) FILTER (
        WHERE category.required
          AND scores.expected_assessments > 0
          AND scores.approved_marks = scores.expected_assessments
      ) AS completed_required_categories
    FROM student_subjects subjects
    LEFT JOIN category_scores scores
      ON scores.student_membership_id = subjects.student_membership_id
     AND scores.section_id = subjects.section_id
     AND scores.subject_name = subjects.subject_name
     AND scores.term_id = subjects.term_id
    LEFT JOIN public.school_assessment_categories category ON category.id = scores.category_id
    GROUP BY subjects.student_membership_id, subjects.section_id, subjects.grade_label,
             subjects.subject_name, subjects.term_id, subjects.school_id
  ),
  required_counts AS (
    SELECT school_id, academic_year_id, grade_label,
           count(*) FILTER (WHERE required) AS required_categories
    FROM public.school_assessment_categories
    WHERE school_id = v_school_id
      AND academic_year_id = (SELECT academic_year_id FROM public.school_terms WHERE id = p_term_id)
      AND (v_division_scope IS NULL OR EXISTS (
        SELECT 1 FROM public.school_division_grade_mappings mapping
        WHERE mapping.school_id = public.school_assessment_categories.school_id
          AND mapping.division_scope = v_division_scope
          AND mapping.grade_label = public.school_assessment_categories.grade_label
      ))
    GROUP BY school_id, academic_year_id, grade_label
  ),
  calculated AS (
    SELECT
      completed.*,
      CASE WHEN completed.completed_required_categories >= required_counts.required_categories
                  OR coalesce(policy.missing_mark_rule, 'incomplete') = 'zero'
           THEN round(completed.weighted_average, 2)
           ELSE NULL END AS final_average,
      coalesce(policy.rank_scope, 'section') AS rank_scope,
      scales.letter_grade
    FROM completed
    JOIN required_counts USING (school_id, grade_label)
    LEFT JOIN public.school_grading_policies policy
      ON policy.school_id = completed.school_id
     AND policy.academic_year_id = (SELECT academic_year_id FROM public.school_terms WHERE id = p_term_id)
     AND policy.grade_label = completed.grade_label
    LEFT JOIN LATERAL (
      SELECT scale.letter_grade
      FROM public.school_grade_scales scale
      WHERE scale.school_id = completed.school_id
        AND scale.grade_label = completed.grade_label
        AND completed.weighted_average BETWEEN scale.minimum_score AND scale.maximum_score
      ORDER BY scale.minimum_score DESC
      LIMIT 1
    ) scales ON true
  ),
  student_totals AS (
    SELECT
      student_membership_id,
      section_id,
      grade_label,
      term_id,
      school_id,
      CASE WHEN bool_or(final_average IS NULL) THEN NULL
           ELSE round(avg(final_average), 2)
      END AS overall_average,
      coalesce(max(rank_scope), 'section') AS overall_rank_scope
    FROM calculated
    GROUP BY student_membership_id, section_id, grade_label, term_id, school_id
  ),
  overall_ranked AS (
    SELECT totals.*,
      CASE WHEN overall_average IS NULL THEN NULL
           ELSE rank() OVER (
             PARTITION BY CASE
               WHEN overall_rank_scope = 'grade' THEN grade_label
               ELSE section_id::text
             END
             ORDER BY overall_average DESC
           )::integer
      END AS overall_rank
    FROM student_totals totals
  ),
  ranked AS (
    SELECT calculated.*,
      overall_ranked.overall_average,
      overall_ranked.overall_rank,
      CASE WHEN calculated.final_average IS NULL THEN NULL
           ELSE rank() OVER (
             PARTITION BY calculated.subject_name,
               CASE WHEN calculated.rank_scope = 'grade' THEN calculated.grade_label ELSE calculated.section_id::text END
             ORDER BY calculated.final_average DESC
           )::integer
      END AS calculated_rank
    FROM calculated
    JOIN overall_ranked USING (student_membership_id, section_id, grade_label, term_id, school_id)
  )
  INSERT INTO public.school_term_results(
    school_id, term_id, student_membership_id, section_id, grade_label,
    subject_name, average_score, letter_grade, rank_position,
    overall_average_score, overall_rank_position, status, calculated_at, updated_at
  )
  SELECT school_id, term_id, student_membership_id, section_id, grade_label,
         subject_name, final_average, letter_grade, calculated_rank,
         overall_average, overall_rank,
         CASE WHEN final_average IS NULL THEN 'incomplete' ELSE 'calculated' END,
         now(), now()
  FROM ranked
  ON CONFLICT (term_id, student_membership_id, subject_name, section_id)
  DO UPDATE SET
    section_id = EXCLUDED.section_id,
    grade_label = EXCLUDED.grade_label,
    average_score = EXCLUDED.average_score,
    letter_grade = EXCLUDED.letter_grade,
    rank_position = EXCLUDED.rank_position,
    overall_average_score = EXCLUDED.overall_average_score,
    overall_rank_position = EXCLUDED.overall_rank_position,
    status = EXCLUDED.status,
    calculated_at = now(),
    updated_at = now()
  WHERE public.school_term_results.status <> 'published';

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_publish_term_results(p_term_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school_id uuid;
  v_count integer;
  v_division_scope text;
BEGIN
  SELECT school_id INTO v_school_id FROM public.school_terms WHERE id = p_term_id FOR UPDATE;
  SELECT appointment.division_scope INTO v_division_scope
  FROM public.school_terms term
  JOIN public.school_memberships director
    ON director.school_id = term.school_id
   AND director.user_id = auth.uid()
   AND director.school_role = 'teacher'
   AND director.status = 'active'
  JOIN public.school_leadership_appointments appointment
    ON appointment.school_id = director.school_id
   AND appointment.membership_id = director.id
  WHERE term.id = p_term_id
    AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
    AND appointment.status = 'active'
            AND appointment.permissions @> ARRAY['review_results']::text[]
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ORDER BY appointment.created_at DESC
  LIMIT 1;

  IF v_school_id IS NULL OR (NOT public.school_is_admin(v_school_id) AND v_division_scope IS NULL) THEN
    RAISE EXCEPTION 'An active Division Director for this grade scope is required to publish official term results';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.school_term_results
    WHERE term_id = p_term_id AND status = 'incomplete'
      AND (v_division_scope IS NULL OR EXISTS (
        SELECT 1 FROM public.school_division_grade_mappings mapping
        WHERE mapping.school_id = school_term_results.school_id
          AND mapping.division_scope = v_division_scope
          AND mapping.grade_label = school_term_results.grade_label
      ))
  ) THEN
    RAISE EXCEPTION 'Some subject results are incomplete; resolve missing marks before publishing';
  END IF;
  UPDATE public.school_term_results
  SET status = 'published', published_by = auth.uid(), published_at = now(), updated_at = now()
  WHERE term_id = p_term_id AND status = 'calculated'
    AND (v_division_scope IS NULL OR EXISTS (
      SELECT 1 FROM public.school_division_grade_mappings mapping
      WHERE mapping.school_id = school_term_results.school_id
        AND mapping.division_scope = v_division_scope
        AND mapping.grade_label = school_term_results.grade_label
    ));
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN RAISE EXCEPTION 'No calculated results are ready to publish'; END IF;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.school_can_view_term_result(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_view_term_result(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.school_calculate_term_results(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_calculate_term_results(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.school_publish_term_results(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_publish_term_results(uuid) TO authenticated;

COMMIT;
