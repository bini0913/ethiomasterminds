BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(16);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname='public' AND tablename='school_term_results'
      AND indexname='school_term_results_term_student_subject_section_uidx'
  ),
  'term results have the four-column identity used by the calculation upsert'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.school_term_results'::regclass
      AND contype='u'
      AND pg_get_constraintdef(oid)='UNIQUE (term_id, student_membership_id, subject_name)'
  ),
  'legacy three-column uniqueness no longer blocks separate section results'
);
SELECT ok(
  to_regclass('public.school_term_result_events') IS NOT NULL,
  'immutable term-result event history exists'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.school_term_result_events'::regclass),
  'result event history is protected by row-level security'
);
SELECT ok(
  has_table_privilege('authenticated','public.school_term_result_events','SELECT')
  AND NOT has_table_privilege('authenticated','public.school_term_result_events','INSERT')
  AND NOT has_table_privilege('authenticated','public.school_term_result_events','UPDATE')
  AND NOT has_table_privilege('authenticated','public.school_term_result_events','DELETE'),
  'authenticated clients can read permitted history but cannot alter audit records'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
    AND tablename='school_term_result_events'
    AND policyname='school_term_result_events_leadership_read'),
  'result history reads have an explicit leadership policy'
);
SELECT ok(
  to_regprocedure('public.school_audit_term_result_change()') IS NOT NULL
  AND EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.school_term_results'::regclass
    AND tgname='school_term_result_audit' AND NOT tgisinternal),
  'all result inserts and updates are captured by an audit trigger'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.school_audit_term_result_change()'::regprocedure),
  'audit writes use a controlled security definer'
);
SELECT ok(
  to_regprocedure('public.school_reopen_term_result(uuid,text)') IS NOT NULL,
  'published result correction uses a dedicated RPC'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.school_reopen_term_result(uuid,text)'::regprocedure),
  'result correction is enforced in a controlled security definer'
);
SELECT ok(
  has_function_privilege('authenticated','public.school_reopen_term_result(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('anon','public.school_reopen_term_result(uuid,text)','EXECUTE')
  AND NOT has_function_privilege('public','public.school_reopen_term_result(uuid,text)','EXECUTE'),
  'only authenticated sessions can request result correction'
);
SELECT ok(
  position('review_results' IN pg_get_functiondef('public.school_reopen_term_result(uuid,text)'::regprocedure)) > 0,
  'correction requires result-review permission'
);
SELECT ok(
  position('school_division_grade_mappings' IN pg_get_functiondef('public.school_reopen_term_result(uuid,text)'::regprocedure)) > 0,
  'correction is limited to the Director mapped division grade'
);
SELECT ok(
  position('length(trim' IN pg_get_functiondef('public.school_reopen_term_result(uuid,text)'::regprocedure)) > 0,
  'correction requires a recorded reason'
);
SELECT ok(
  position('published_by = NULL' IN pg_get_functiondef('public.school_reopen_term_result(uuid,text)'::regprocedure)) > 0
  AND position('published_at = NULL' IN pg_get_functiondef('public.school_reopen_term_result(uuid,text)'::regprocedure)) > 0,
  'reopening clears the previous publication markers before recalculation'
);
SELECT ok(
  position('reopened' IN pg_get_functiondef('public.school_audit_term_result_change()'::regprocedure)) > 0
  AND position('before_data' IN pg_get_functiondef('public.school_audit_term_result_change()'::regprocedure)) > 0,
  'corrections preserve before-and-after state in the audit history'
);

SELECT * FROM finish();
ROLLBACK;
