-- Retire the legacy bootstrap Extreme Admin account that was created with a
-- fixed password in an earlier migration. This is intentionally idempotent:
-- environments that never created the account are unchanged.
--
-- Do not replace this with a new seeded credential. Administrative bootstrap
-- must happen out of band with a random, expiring secret and an audit trail.
DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id
  INTO v_user_id
  FROM auth.users
  WHERE email = 'bini09.extreme.admin@ethiomasterminds.com'
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM public.user_roles
  WHERE user_id = v_user_id
    AND role = 'extreme_admin'::public.app_role;

  UPDATE auth.users
  SET encrypted_password = crypt(gen_random_uuid()::text, gen_salt('bf')),
      banned_until = 'infinity'::timestamptz,
      confirmation_token = '',
      recovery_token = '',
      email_change_token_new = '',
      email_change = '',
      updated_at = now()
  WHERE id = v_user_id;
END;
$$;
