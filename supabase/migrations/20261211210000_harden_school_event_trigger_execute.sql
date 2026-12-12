-- Remove unnecessary API execution access from trigger-only SECURITY DEFINER functions.
-- Their triggers continue to invoke them automatically; clients do not need RPC access.
BEGIN;

REVOKE ALL ON FUNCTION public.school_record_academic_intervention_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_record_curriculum_progress_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_record_curriculum_unit_event() FROM PUBLIC, anon, authenticated;

-- This helper is safe for signed-in students but does not need anonymous execution.
REVOKE EXECUTE ON FUNCTION public.student_can_view_assigned_quiz(uuid) FROM PUBLIC, anon;

COMMIT;
