BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(17);

SELECT ok(to_regclass('public.school_student_quiz_attempts') IS NOT NULL, 'school quiz attempts have a dedicated result store');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.school_student_quiz_attempts'::regclass), 'school quiz attempt storage has RLS enabled');
SELECT ok(NOT has_table_privilege('authenticated', 'public.school_student_quiz_attempts', 'SELECT'), 'students cannot read attempt storage directly');
SELECT ok(NOT has_table_privilege('authenticated', 'public.school_student_quiz_attempts', 'INSERT'), 'students cannot forge quiz attempts');
SELECT ok(NOT has_table_privilege('authenticated', 'public.school_student_quiz_attempts', 'UPDATE'), 'students cannot change quiz results');

SELECT ok(to_regprocedure('public.school_student_start_quiz_attempt(uuid,uuid)') IS NOT NULL, 'school quiz start RPC exists');
SELECT ok(to_regprocedure('public.school_student_submit_quiz_attempt(uuid,jsonb)') IS NOT NULL, 'school quiz submit RPC exists');
SELECT ok(to_regprocedure('public.school_student_list_quiz_attempts(uuid)') IS NOT NULL, 'school quiz result history RPC exists');
SELECT ok(has_function_privilege('authenticated', 'public.school_student_start_quiz_attempt(uuid,uuid)', 'EXECUTE'), 'authenticated students can start an attempt through the guarded RPC');
SELECT ok(has_function_privilege('authenticated', 'public.school_student_submit_quiz_attempt(uuid,jsonb)', 'EXECUTE'), 'authenticated students can submit an attempt through the guarded RPC');
SELECT ok(has_function_privilege('authenticated', 'public.school_student_list_quiz_attempts(uuid)', 'EXECUTE'), 'authenticated students can read their result history through the guarded RPC');
SELECT ok(NOT has_function_privilege('anon', 'public.school_student_start_quiz_attempt(uuid,uuid)', 'EXECUTE'), 'anonymous users cannot start school quizzes');
SELECT ok(NOT has_function_privilege('anon', 'public.school_student_submit_quiz_attempt(uuid,jsonb)', 'EXECUTE'), 'anonymous users cannot submit school quizzes');

SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure), 'quiz start runs with server-side privileges');
SELECT ok(position('school_role = ''student''' in pg_get_functiondef('public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure)) > 0
  AND position('status = ''active''' in pg_get_functiondef('public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure)) > 0
  AND position('school_section_id = v_student.section_id' in pg_get_functiondef('public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure)) > 0,
  'quiz start binds the exact active student membership and section');
SELECT ok(position('get_student_question_bank' in pg_get_functiondef('public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure)) > 0
  AND position('correct_answer' in pg_get_functiondef('public.school_student_start_quiz_attempt(uuid,uuid)'::regprocedure)) = 0,
  'quiz start returns prompt-only question data without answer keys');
SELECT ok(position('v_question.correct_answer' in pg_get_functiondef('public.school_student_submit_quiz_attempt(uuid,jsonb)'::regprocedure)) > 0
  AND position('expires_at' in pg_get_functiondef('public.school_student_submit_quiz_attempt(uuid,jsonb)'::regprocedure)) > 0
  AND position('status = ''active''' in pg_get_functiondef('public.school_student_submit_quiz_attempt(uuid,jsonb)'::regprocedure)) > 0,
  'quiz submission checks the server answer key, deadline, and current active enrollment');

SELECT * FROM finish();
ROLLBACK;
