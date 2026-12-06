-- Student-issued, short-lived parent link codes. All writes are performed by
-- narrowly scoped RPCs; clients cannot choose or rewrite parent/student IDs.
ALTER TABLE public.parent_links
  ALTER COLUMN parent_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS parent_links_link_code_uidx
  ON public.parent_links (upper(link_code));

-- Remove every legacy direct-write policy, not only the former parent policy.
-- Parent-link mutations must go through the role-checked, single-use RPCs below.
DO $policies$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT policy.polname
    FROM pg_catalog.pg_policy AS policy
    WHERE policy.polrelid = 'public.parent_links'::regclass
      AND policy.polcmd IN ('a', 'w', 'd', '*')
  LOOP
    EXECUTE format(
      'DROP POLICY %I ON public.parent_links',
      policy_record.polname
    );
  END LOOP;
END;
$policies$;

ALTER TABLE public.parent_links ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.create_parent_link_code()
RETURNS TABLE(code text, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_student_id uuid := auth.uid();
  v_code text;
  v_expires_at timestamptz := now() + interval '15 minutes';
  v_attempt integer := 0;
BEGIN
  IF v_student_id IS NULL
     OR NOT public.has_role(v_student_id, 'student'::public.app_role) THEN
    RAISE EXCEPTION 'Only signed-in student accounts can create parent link codes'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.parent_links
     SET status = 'expired'
   WHERE student_id = v_student_id
     AND parent_id IS NULL
     AND status = 'pending';

  LOOP
    v_attempt := v_attempt + 1;
    v_code := upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12));
    BEGIN
      INSERT INTO public.parent_links (student_id, parent_id, link_code, status, expires_at)
      VALUES (v_student_id, NULL, v_code, 'pending', v_expires_at);
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 5 THEN
        RAISE;
      END IF;
    END;
  END LOOP;

  RETURN QUERY SELECT v_code, v_expires_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.claim_parent_link_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
  v_parent_id uuid := auth.uid();
  v_link public.parent_links%ROWTYPE;
  v_student_name text;
BEGIN
  IF v_parent_id IS NULL
     OR NOT public.has_role(v_parent_id, 'parent'::public.app_role) THEN
    RAISE EXCEPTION 'Only signed-in parent accounts can claim a student link code'
      USING ERRCODE = '42501';
  END IF;

  IF p_code IS NULL OR length(trim(p_code)) <> 12 THEN
    RAISE EXCEPTION 'Enter a valid 12-character student link code'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_link
    FROM public.parent_links
   WHERE upper(link_code) = upper(trim(p_code))
     AND parent_id IS NULL
     AND status = 'pending'
     AND expires_at > now()
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This link code is invalid, expired, or already used'
      USING ERRCODE = '22023';
  END IF;

  IF v_link.student_id = v_parent_id
     OR NOT public.has_role(v_link.student_id, 'student'::public.app_role) THEN
    RAISE EXCEPTION 'This code cannot be used for this account'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.parent_links
     SET parent_id = v_parent_id,
         status = 'linked',
         linked_at = now()
   WHERE id = v_link.id
     AND parent_id IS NULL
     AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This link code has already been claimed'
      USING ERRCODE = '40001';
  END IF;

  SELECT profile.name
    INTO v_student_name
    FROM public.profiles AS profile
   WHERE profile.id = v_link.student_id;

  RETURN jsonb_build_object('student_id', v_link.student_id, 'name', coalesce(v_student_name, 'Your child'));
END;
$function$;

REVOKE ALL ON FUNCTION public.create_parent_link_code() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_parent_link_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_parent_link_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_parent_link_code(text) TO authenticated;
