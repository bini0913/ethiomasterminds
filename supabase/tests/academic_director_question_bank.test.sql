BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(9);

SELECT ok(to_regprocedure('public.school_academic_director_question_bank(uuid)') IS NOT NULL, 'Academic Director question bank RPC exists');
SELECT ok(has_function_privilege('authenticated', 'public.school_academic_director_question_bank(uuid)', 'execute'), 'authenticated users can invoke the guarded question bank RPC');
SELECT ok(NOT has_function_privilege('anon', 'public.school_academic_director_question_bank(uuid)', 'execute'), 'anonymous users cannot invoke the question bank RPC');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_academic_director_question_bank(uuid)'::regprocedure), 'question bank aggregation runs in a security definer function');
SELECT ok((SELECT provolatile = 's' FROM pg_proc WHERE oid = 'public.school_academic_director_question_bank(uuid)'::regprocedure), 'question bank RPC is read-only and stable');
SELECT ok(pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) LIKE '%appointment.position = ''academic_director''%' AND pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) LIKE '%review_assessments%', 'RPC requires an active Academic Director with assessment review permission');
SELECT ok(pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) LIKE '%quiz.school_id = p_school_id%', 'RPC scopes all returned quiz sets to the requested school');
SELECT ok(pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) LIKE '%question_type_counts%' AND pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) LIKE '%difficulty_counts%', 'RPC returns aggregate question composition without answer payloads');
SELECT ok(pg_get_functiondef('public.school_academic_director_question_bank(uuid)'::regprocedure) NOT LIKE '%correct_answer%', 'RPC does not expose question answer keys');

SELECT * FROM finish();
ROLLBACK;
