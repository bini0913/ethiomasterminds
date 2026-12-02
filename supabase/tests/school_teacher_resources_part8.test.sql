BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(9);

SELECT ok(
  to_regprocedure('public.school_teacher_resubmit_library_book(uuid)') IS NOT NULL,
  'guarded school resource resubmission RPC exists'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_teacher_resubmit_library_book(uuid)', 'EXECUTE'),
  'authenticated teachers can invoke the guarded resource resubmission RPC'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.school_teacher_resubmit_library_book(uuid)', 'EXECUTE'),
  'anonymous callers cannot resubmit school resources'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_teacher_resubmit_library_book(uuid)'::regprocedure),
  'resource resubmission runs as a security definer transaction'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%school_can_manage_library_book(p_book_id)%'
  AND pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%school_review_status NOT IN (''draft'', ''rejected'')%',
  'resubmission requires the original active assigned teacher and a draft or rejected resource'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%school_review_status = ''pending''%'
  AND pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%status = ''pending''%',
  'resubmission returns the resource and moderation record to pending review'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%app.school_book_transition%'
  AND pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%school_teacher_membership_id = v_book.school_teacher_membership_id%',
  'resubmission uses the existing guarded transition and preserves teacher ownership'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_resubmit_library_book(uuid)'::regprocedure)
    LIKE '%v_upload_count <> 1%',
  'missing or inconsistent upload audit records abort resubmission atomically'
);
SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_proc proc,
         LATERAL aclexplode(COALESCE(proc.proacl, acldefault('f', proc.proowner))) privilege
    WHERE proc.oid = 'public.school_teacher_resubmit_library_book(uuid)'::regprocedure
      AND privilege.grantee = 0
      AND privilege.privilege_type = 'EXECUTE'
  )
  AND NOT has_function_privilege('anon', 'public.school_teacher_resubmit_library_book(uuid)', 'EXECUTE'),
  'resource resubmission is not executable by public or anonymous roles'
);

SELECT * FROM finish();
ROLLBACK;
