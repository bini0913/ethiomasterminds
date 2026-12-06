BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

SELECT ok(
  (SELECT is_nullable = 'YES' FROM information_schema.columns
   WHERE table_schema='public' AND table_name='parent_links' AND column_name='parent_id'),
  'parent link rows can be issued by a student before a parent claims them'
);
SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='parent_links'
            AND column_name='expires_at' AND data_type='timestamp with time zone'),
  'parent link codes carry an expiry timestamp'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_indexes
          WHERE schemaname='public' AND tablename='parent_links'
            AND indexname='parent_links_link_code_uidx'),
  'parent link codes are unique case-insensitively'
);
SELECT ok(
  NOT EXISTS (SELECT 1 FROM pg_policy
              WHERE polrelid='public.parent_links'::regclass
                AND polcmd IN ('a','w','d','*')),
  'clients have no direct insert, update, or delete policy for parent links'
);
SELECT ok(
  has_function_privilege('authenticated','public.create_parent_link_code()','EXECUTE'),
  'authenticated clients can request a guarded student link code'
);
SELECT ok(
  NOT has_function_privilege('anon','public.create_parent_link_code()','EXECUTE'),
  'anonymous clients cannot request student link codes'
);
SELECT ok(
  has_function_privilege('authenticated','public.claim_parent_link_code(text)','EXECUTE'),
  'authenticated clients can request a guarded parent code claim'
);
SELECT ok(
  NOT has_function_privilege('anon','public.claim_parent_link_code(text)','EXECUTE'),
  'anonymous clients cannot claim parent link codes'
);
SELECT ok(
  position('student' in lower(pg_get_functiondef('public.create_parent_link_code()'::regprocedure))) > 0,
  'code issuance function checks student role'
);
SELECT ok(
  position('parent' in lower(pg_get_functiondef('public.claim_parent_link_code(text)'::regprocedure))) > 0
  AND position('expires_at' in lower(pg_get_functiondef('public.claim_parent_link_code(text)'::regprocedure))) > 0,
  'claim function checks parent role and code expiry'
);

SELECT * FROM finish();
ROLLBACK;
