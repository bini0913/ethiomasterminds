BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

SELECT ok(to_regprocedure('public.school_academic_director_curriculum_coverage(uuid)') IS NOT NULL, 'curriculum coverage RPC exists');
SELECT ok(has_function_privilege('authenticated','public.school_academic_director_curriculum_coverage(uuid)','execute'), 'authenticated sessions can call curriculum coverage RPC');
SELECT ok(NOT has_function_privilege('anon','public.school_academic_director_curriculum_coverage(uuid)','execute'), 'anonymous sessions cannot call curriculum coverage RPC');
SELECT ok(NOT has_function_privilege('public','public.school_academic_director_curriculum_coverage(uuid)','execute'), 'public cannot call curriculum coverage RPC');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='public.school_academic_director_curriculum_coverage(uuid)'::regprocedure), 'curriculum coverage RPC is security definer');
SELECT ok((SELECT provolatile = 's' FROM pg_proc WHERE oid='public.school_academic_director_curriculum_coverage(uuid)'::regprocedure), 'curriculum coverage RPC is stable and read-only');
SELECT ok((SELECT proconfig @> ARRAY['search_path=pg_catalog, public'] FROM pg_proc WHERE oid='public.school_academic_director_curriculum_coverage(uuid)'::regprocedure), 'curriculum coverage RPC pins its search path');
SELECT ok(pg_get_functiondef('public.school_academic_director_curriculum_coverage(uuid)'::regprocedure) LIKE '%position = ''academic_director''%', 'RPC requires the Academic Director appointment');
SELECT ok(pg_get_functiondef('public.school_academic_director_curriculum_coverage(uuid)'::regprocedure) LIKE '%view_curriculum%', 'RPC requires curriculum permission');
SELECT ok(pg_get_functiondef('public.school_academic_director_curriculum_coverage(uuid)'::regprocedure) LIKE '%LEFT JOIN public.school_curriculum_progress%', 'units without progress remain visible');

SELECT * FROM finish();
ROLLBACK;
