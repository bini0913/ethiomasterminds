BEGIN;

-- Allow the original assigned teacher to correct a rejected school resource and
-- send it back through the existing academic review queue. The file and its
-- immutable school/section/subject ownership are retained.
CREATE OR REPLACE FUNCTION public.school_teacher_resubmit_library_book(p_book_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_book public.library_books%ROWTYPE;
  v_upload_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_book
  FROM public.library_books
  WHERE id = p_book_id
  FOR UPDATE;

  IF v_book.id IS NULL
     OR v_book.school_id IS NULL
     OR v_book.school_review_status NOT IN ('draft', 'rejected')
     OR NOT public.school_can_manage_library_book(p_book_id) THEN
    RAISE EXCEPTION 'Only the assigned active teacher can resubmit a draft or rejected resource';
  END IF;

  PERFORM set_config('app.school_book_transition', 'review', true);

  UPDATE public.library_books
  SET school_review_status = 'pending',
      status = 'pending',
      updated_at = now()
  WHERE id = p_book_id;

  UPDATE public.book_uploads
  SET school_review_status = 'pending',
      status = 'pending',
      moderated_by = NULL,
      moderated_at = NULL,
      moderation_note = NULL,
      updated_at = now()
  WHERE book_id = p_book_id
    AND school_id = v_book.school_id
    AND school_teacher_membership_id = v_book.school_teacher_membership_id;

  GET DIAGNOSTICS v_upload_count = ROW_COUNT;
  IF v_upload_count <> 1 THEN
    RAISE EXCEPTION 'The resource review record is missing or inconsistent';
  END IF;

  PERFORM set_config('app.school_book_transition', '', true);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_teacher_resubmit_library_book(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_resubmit_library_book(uuid) TO authenticated;

COMMIT;
