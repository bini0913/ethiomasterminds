BEGIN;

-- The legacy library status trigger must keep school review metadata aligned
-- with the parent library_books row. Otherwise the guarded book_uploads trigger
-- rejects a valid school approval because the two review states temporarily
-- diverge during school_review_library_book().
CREATE OR REPLACE FUNCTION public.sync_library_book_uploads()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.book_uploads (
      book_id,
      uploader_id,
      status,
      moderation_note,
      moderated_at,
      school_id,
      school_section_id,
      school_teacher_membership_id,
      school_review_status
    )
    VALUES (
      NEW.id,
      NEW.uploader_id,
      NEW.status,
      CASE
        WHEN NEW.status = 'approved' THEN 'Auto-approved by role policy'
        ELSE 'Awaiting teacher/admin moderation'
      END,
      CASE WHEN NEW.status = 'approved' THEN now() ELSE NULL END,
      NEW.school_id,
      NEW.school_section_id,
      NEW.school_teacher_membership_id,
      NEW.school_review_status
    )
    ON CONFLICT (book_id) DO NOTHING;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND (
       NEW.status IS DISTINCT FROM OLD.status
       OR NEW.school_id IS DISTINCT FROM OLD.school_id
       OR NEW.school_section_id IS DISTINCT FROM OLD.school_section_id
       OR NEW.school_teacher_membership_id IS DISTINCT FROM OLD.school_teacher_membership_id
       OR NEW.school_review_status IS DISTINCT FROM OLD.school_review_status
     ) THEN
    UPDATE public.book_uploads
    SET status = NEW.status,
        school_id = NEW.school_id,
        school_section_id = NEW.school_section_id,
        school_teacher_membership_id = NEW.school_teacher_membership_id,
        school_review_status = NEW.school_review_status,
        moderation_note = CASE
          WHEN NEW.status IS DISTINCT FROM OLD.status
            THEN COALESCE(moderation_note, 'Status synced from library_books')
          ELSE moderation_note
        END,
        moderated_at = CASE
          WHEN NEW.status IS DISTINCT FROM OLD.status THEN now()
          ELSE moderated_at
        END,
        updated_at = now()
    WHERE book_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_library_book_uploads_trigger ON public.library_books;
CREATE TRIGGER sync_library_book_uploads_trigger
AFTER INSERT OR UPDATE OF
  status,
  school_id,
  school_section_id,
  school_teacher_membership_id,
  school_review_status
ON public.library_books
FOR EACH ROW
EXECUTE FUNCTION public.sync_library_book_uploads();

COMMIT;
