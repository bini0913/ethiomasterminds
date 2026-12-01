-- School Teacher Part 3: assessment consistency and complete mark submission.
-- Keep assessment metadata aligned with the section's academic year and grade.
CREATE OR REPLACE FUNCTION public.school_validate_teacher_assessment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_section public.school_sections%ROWTYPE;
  v_term public.school_terms%ROWTYPE;
  v_category public.school_assessment_categories%ROWTYPE;
  v_creator public.school_memberships%ROWTYPE;
BEGIN
  SELECT * INTO v_section FROM public.school_sections
  WHERE id = NEW.section_id AND school_id = NEW.school_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment section is not in this school';
  END IF;

  SELECT * INTO v_term FROM public.school_terms
  WHERE id = NEW.term_id AND school_id = NEW.school_id;
  IF NOT FOUND OR v_term.academic_year_id IS DISTINCT FROM v_section.academic_year_id
     OR NEW.academic_year_id IS DISTINCT FROM v_section.academic_year_id THEN
    RAISE EXCEPTION 'Assessment term and academic year must match the selected section';
  END IF;

  SELECT * INTO v_category FROM public.school_assessment_categories
  WHERE id = NEW.category_id AND school_id = NEW.school_id;
  IF NOT FOUND OR v_category.academic_year_id IS DISTINCT FROM v_section.academic_year_id
     OR v_category.grade_label IS DISTINCT FROM v_section.grade_label THEN
    RAISE EXCEPTION 'Assessment category must match the section grade and academic year';
  END IF;

  SELECT * INTO v_creator FROM public.school_memberships
  WHERE id = NEW.created_by_membership_id AND school_id = NEW.school_id;
  IF NOT FOUND OR v_creator.school_role <> 'teacher' OR v_creator.status <> 'active'
     OR v_creator.user_id IS DISTINCT FROM auth.uid()
     OR NOT public.school_can_teach_subject(NEW.school_id, NEW.section_id, NEW.subject_name) THEN
    RAISE EXCEPTION 'Assessment creator must be an active teacher assigned to this subject and section';
  END IF;

  IF trim(coalesce(NEW.title, '')) = '' OR NEW.max_score <= 0 THEN
    RAISE EXCEPTION 'Assessment title and a positive maximum score are required';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_teacher_assessment_consistency ON public.school_assessments;
CREATE TRIGGER school_teacher_assessment_consistency
BEFORE INSERT OR UPDATE OF school_id, academic_year_id, term_id, section_id, category_id, subject_name, title, max_score, created_by_membership_id
ON public.school_assessments
FOR EACH ROW EXECUTE FUNCTION public.school_validate_teacher_assessment();

-- Submission is atomic and requires a mark for every currently active student
-- in the assessment section, with no mark rows for out-of-section students.
CREATE OR REPLACE FUNCTION public.school_submit_assessment(p_assessment_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_assessment public.school_assessments%ROWTYPE;
  v_expected_count integer;
  v_mark_count integer;
  v_invalid_count integer;
BEGIN
  SELECT * INTO v_assessment
  FROM public.school_assessments
  WHERE id = p_assessment_id
  FOR UPDATE;

  IF NOT FOUND OR NOT public.school_can_manage_assessment(p_assessment_id) THEN
    RAISE EXCEPTION 'Only the assigned teacher can submit this assessment';
  END IF;

  SELECT count(*) INTO v_expected_count
  FROM public.school_memberships student
  WHERE student.school_id = v_assessment.school_id
    AND student.school_role = 'student'
    AND student.status = 'active'
    AND student.section_id = v_assessment.section_id;

  SELECT count(*) INTO v_mark_count
  FROM public.school_student_marks mark
  WHERE mark.assessment_id = p_assessment_id;

  IF v_expected_count = 0 THEN
    RAISE EXCEPTION 'No active students are enrolled in this section';
  END IF;
  IF v_mark_count <> v_expected_count THEN
    RAISE EXCEPTION 'Complete marks for all active students before submitting (% of %)', v_mark_count, v_expected_count;
  END IF;

  SELECT count(*) INTO v_invalid_count
  FROM public.school_student_marks mark
  JOIN public.school_memberships student ON student.id = mark.student_membership_id
  WHERE mark.assessment_id = p_assessment_id
    AND (student.school_id <> v_assessment.school_id
      OR student.school_role <> 'student'
      OR student.status <> 'active'
      OR student.section_id <> v_assessment.section_id
      OR mark.score < 0
      OR mark.score > v_assessment.max_score
      OR mark.entered_by_membership_id <> v_assessment.created_by_membership_id);
  IF v_invalid_count > 0 THEN
    RAISE EXCEPTION 'Marks contain students, scores, or authors outside the assessment rules';
  END IF;

  PERFORM set_config('app.school_assessment_transition', 'submit', true);
  UPDATE public.school_assessments
  SET status = 'submitted', updated_at = now()
  WHERE id = p_assessment_id AND status IN ('draft', 'rejected');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment is not in a submittable state';
  END IF;

  UPDATE public.school_student_marks
  SET status = 'submitted', updated_at = now()
  WHERE assessment_id = p_assessment_id AND status IN ('draft', 'rejected');
  PERFORM set_config('app.school_assessment_transition', '', true);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_validate_teacher_assessment() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_submit_assessment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_submit_assessment(uuid) TO authenticated;
