-- Parent portal overview must only project children explicitly linked to the
-- authenticated parent account. The former function also returned a student's
-- own account row, which allowed the parent UI to treat a parent as a learner.
CREATE OR REPLACE FUNCTION public.get_parent_portal_overview()
RETURNS TABLE (
  student_id uuid,
  student_name text,
  grade text,
  pending_assignments bigint,
  recent_quizzes bigint,
  average_recent_score numeric,
  outstanding_amount numeric,
  open_invoices bigint,
  overdue_invoices bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
  WITH authorized_students AS (
    SELECT link.student_id
    FROM public.parent_links AS link
    WHERE link.parent_id = (SELECT auth.uid())
      AND link.status = 'linked'
      AND public.has_role((SELECT auth.uid()), 'parent'::public.app_role)
  )
  SELECT
    profile.id AS student_id,
    coalesce(profile.name, 'Student')::text AS student_name,
    profile.grade,
    (
      SELECT count(*)
      FROM public.quiz_assignments AS assignment
      WHERE (assignment.student_id = profile.id OR EXISTS (
        SELECT 1
        FROM public.class_students AS class_student
        WHERE class_student.class_id = assignment.class_id
          AND class_student.student_id = profile.id
      ))
      AND NOT EXISTS (
        SELECT 1
        FROM public.quiz_results AS result
        WHERE result.student_id = profile.id
          AND result.quiz_id = assignment.quiz_id
          AND result.completed_at >= assignment.created_at
      )
    ) AS pending_assignments,
    (
      SELECT count(*)
      FROM public.quiz_results AS result
      WHERE result.student_id = profile.id
        AND result.completed_at >= now() - interval '30 days'
    ) AS recent_quizzes,
    (
      SELECT round(avg(result.score)::numeric, 1)
      FROM public.quiz_results AS result
      WHERE result.student_id = profile.id
        AND result.completed_at >= now() - interval '30 days'
    ) AS average_recent_score,
    coalesce((
      SELECT sum(greatest(invoice.total - invoice.amount_paid, 0))
      FROM public.finance_invoices AS invoice
      WHERE invoice.student_id = profile.id
        AND invoice.status IN ('issued', 'partial', 'overdue')
    ), 0)::numeric AS outstanding_amount,
    (
      SELECT count(*)
      FROM public.finance_invoices AS invoice
      WHERE invoice.student_id = profile.id
        AND invoice.status IN ('issued', 'partial', 'overdue')
    ) AS open_invoices,
    (
      SELECT count(*)
      FROM public.finance_invoices AS invoice
      WHERE invoice.student_id = profile.id
        AND invoice.status = 'overdue'
    ) AS overdue_invoices
  FROM authorized_students AS authorized
  JOIN public.profiles AS profile ON profile.id = authorized.student_id
  ORDER BY profile.name;
$function$;

REVOKE ALL ON FUNCTION public.get_parent_portal_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_parent_portal_overview() TO authenticated;
