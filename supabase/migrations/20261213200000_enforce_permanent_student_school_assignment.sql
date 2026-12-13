-- A student identity is permanently bound to the school selected at account creation.
-- Keep the historical membership row (including transferred/deactivated records) and
-- prevent a second school membership from ever being attached to the same student user.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.school_memberships
    WHERE school_role = 'student'
    GROUP BY user_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot enforce permanent student school assignment: duplicate historical student memberships exist. Reconcile them explicitly without deleting school records.';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS school_student_account_single_school_ever
  ON public.school_memberships(user_id)
  WHERE school_role = 'student';

COMMENT ON INDEX public.school_student_account_single_school_ever IS
  'A student account may have exactly one school membership for its entire lifetime; school_id and user_id remain immutable and historical membership rows are retained.';

COMMIT;
