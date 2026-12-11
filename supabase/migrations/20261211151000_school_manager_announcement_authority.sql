-- The School Admin membership role is retired. School Manager now owns
-- school-wide announcement creation and review; teachers remain limited to
-- draft announcements for their assigned sections.
CREATE OR REPLACE FUNCTION public.school_can_manage_announcement(p_announcement_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_announcements announcement
    WHERE announcement.id = p_announcement_id
      AND announcement.status IN ('draft', 'rejected')
      AND (
        public.school_is_manager(announcement.school_id)
        OR public.school_is_admin(announcement.school_id)
        OR public._is_extreme_admin()
        OR public.school_leadership_has_permission(
          announcement.school_id, 'publish_announcements',
          announcement.grade_label, NULL, announcement.section_id
        )
        OR (
          announcement.created_by_membership_id = public.school_my_membership_id(announcement.school_id)
          AND announcement.audience_type = 'section'
          AND public.school_is_assigned_to_section(announcement.school_id, announcement.section_id)
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.school_validate_announcement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_creator public.school_memberships%ROWTYPE;
  v_transition text := coalesce(current_setting('app.school_announcement_transition', true), '');
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO v_creator
    FROM public.school_memberships
    WHERE id = NEW.created_by_membership_id
      AND school_id = NEW.school_id;

    IF v_creator.id IS NULL
       OR v_creator.user_id <> auth.uid()
       OR v_creator.status <> 'active' THEN
      RAISE EXCEPTION 'Announcement creator must be an active school member';
    END IF;

    IF public.school_is_manager(NEW.school_id)
       OR public.school_is_admin(NEW.school_id)
       OR public._is_extreme_admin()
       OR public.school_leadership_has_permission(
         NEW.school_id, 'publish_announcements', NEW.grade_label, NULL, NEW.section_id
       ) THEN
      IF NEW.status NOT IN ('draft', 'published') THEN
        RAISE EXCEPTION 'School leadership announcements must start as draft or published';
      END IF;
      IF NEW.status = 'published' THEN
        NEW.reviewed_by_membership_id := v_creator.id;
        NEW.reviewed_at := now();
        NEW.published_at := now();
      END IF;
    ELSIF v_creator.school_role = 'teacher' THEN
      IF NEW.audience_type <> 'section'
         OR NEW.status <> 'draft'
         OR NOT public.school_is_assigned_to_section(NEW.school_id, NEW.section_id) THEN
        RAISE EXCEPTION 'Teachers can create draft announcements only for assigned sections';
      END IF;
    ELSE
      RAISE EXCEPTION 'Only the School Manager or assigned teachers can create announcements';
    END IF;
    RETURN NEW;
  END IF;

  IF ROW(NEW.school_id, NEW.created_by_membership_id, NEW.audience_type, NEW.grade_label,
         NEW.section_id, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.school_id, OLD.created_by_membership_id, OLD.audience_type, OLD.grade_label,
         OLD.section_id, OLD.created_at) THEN
    RAISE EXCEPTION 'Announcement ownership and audience scope are immutable';
  END IF;

  IF (NEW.status IS DISTINCT FROM OLD.status
      OR NEW.reviewed_by_membership_id IS DISTINCT FROM OLD.reviewed_by_membership_id
      OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
      OR NEW.review_feedback IS DISTINCT FROM OLD.review_feedback
      OR NEW.published_at IS DISTINCT FROM OLD.published_at)
     AND v_transition NOT IN ('submit', 'review') THEN
    RAISE EXCEPTION 'Announcement submission and review must use the guarded workflow';
  END IF;

  IF v_transition = '' AND NOT public.school_can_manage_announcement(OLD.id) THEN
    RAISE EXCEPTION 'Only authorized school leadership or the assigned teacher can edit this announcement';
  END IF;
  RETURN NEW;
END;
$function$;

DROP POLICY IF EXISTS school_announcements_insert ON public.school_announcements;
CREATE POLICY school_announcements_insert ON public.school_announcements
FOR INSERT TO authenticated
WITH CHECK (
  public.school_is_manager(school_id)
  OR public.school_is_admin(school_id)
  OR public._is_extreme_admin()
  OR public.school_leadership_has_permission(
    school_id, 'publish_announcements', grade_label, NULL, section_id
  )
  OR (
    created_by_membership_id = public.school_my_membership_id(school_id)
    AND audience_type = 'section'
    AND status = 'draft'
    AND public.school_is_assigned_to_section(school_id, section_id)
  )
);

CREATE OR REPLACE FUNCTION public.school_review_announcement(
  p_announcement_id uuid,
  p_approved boolean,
  p_feedback text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_announcement public.school_announcements%ROWTYPE;
  v_reviewer uuid;
BEGIN
  SELECT * INTO v_announcement
  FROM public.school_announcements
  WHERE id = p_announcement_id
  FOR UPDATE;

  IF v_announcement.id IS NULL
     OR v_announcement.status <> 'pending'
     OR NOT (
       public.school_is_manager(v_announcement.school_id)
       OR public.school_is_admin(v_announcement.school_id)
       OR public._is_extreme_admin()
       OR public.school_leadership_has_permission(
         v_announcement.school_id, 'publish_announcements',
         v_announcement.grade_label, NULL, v_announcement.section_id
       )
     ) THEN
    RAISE EXCEPTION 'An authorized School Manager or school leader is required to review this announcement';
  END IF;

  v_reviewer := public.school_my_membership_id(v_announcement.school_id);
  PERFORM set_config('app.school_announcement_transition', 'review', true);
  UPDATE public.school_announcements
  SET status = CASE WHEN p_approved THEN 'published' ELSE 'rejected' END,
      reviewed_by_membership_id = v_reviewer,
      reviewed_at = now(),
      published_at = CASE WHEN p_approved THEN now() ELSE NULL END,
      review_feedback = nullif(trim(p_feedback), '')
  WHERE id = p_announcement_id;
  PERFORM set_config('app.school_announcement_transition', '', true);
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_review_announcement(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_review_announcement(uuid, boolean, text) TO authenticated;
