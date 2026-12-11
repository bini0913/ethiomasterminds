-- Suspended or revoked student memberships must not keep reading school learning records.
-- A suspended account may still be visible to authorized staff for administration,
-- but it is no longer an active student session and must not retain student-facing access.

DO $$
DECLARE
  v_signature regprocedure;
  v_definition text;
  v_restricted regprocedure[] := ARRAY[
    'public.school_can_view_term_result(uuid)'::regprocedure,
    'public.school_can_view_attendance_record(uuid)'::regprocedure,
    'public.school_can_view_behavior_report(uuid)'::regprocedure,
    'public.school_can_view_homework(uuid)'::regprocedure,
    'public.school_can_view_library_book(uuid)'::regprocedure,
    'public.school_can_view_announcement(uuid)'::regprocedure,
    'public.school_can_access_conversation(uuid)'::regprocedure
  ];
BEGIN
  FOREACH v_signature IN ARRAY v_restricted LOOP
    v_definition := pg_get_functiondef(v_signature);
    IF position('status IN (''active'', ''suspended'')' IN v_definition) = 0 THEN
      RAISE EXCEPTION 'Expected suspended-membership access predicate was not found in %', v_signature;
    END IF;

    v_definition := replace(
      v_definition,
      'status IN (''active'', ''suspended'')',
      'status = ''active'''
    );
    EXECUTE v_definition;
  END LOOP;
END;
$$;
