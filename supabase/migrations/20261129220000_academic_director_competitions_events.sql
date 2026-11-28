BEGIN;

CREATE TABLE IF NOT EXISTS public.school_academic_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('competition', 'tournament', 'challenge')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 160),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 3000),
  division_scopes text[] NOT NULL CHECK (cardinality(division_scopes) BETWEEN 1 AND 4),
  grade_labels text[] NOT NULL CHECK (cardinality(grade_labels) >= 1),
  subject_name text NOT NULL DEFAULT '' CHECK (length(subject_name) <= 120),
  rules text NOT NULL DEFAULT '' CHECK (length(rules) <= 5000),
  question_count integer CHECK (question_count IS NULL OR question_count BETWEEN 1 AND 200),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'registration_open', 'active', 'completed', 'cancelled')),
  created_by_membership_id uuid NOT NULL,
  updated_by_membership_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_academic_events_dates_check CHECK (ends_at > starts_at),
  CONSTRAINT school_academic_events_registration_check CHECK (
    (registration_opens_at IS NULL AND registration_closes_at IS NULL)
    OR (registration_opens_at IS NOT NULL AND registration_closes_at IS NOT NULL
      AND registration_closes_at >= registration_opens_at
      AND registration_closes_at <= starts_at)
  ),
  CONSTRAINT school_academic_events_year_school_fk
    FOREIGN KEY (academic_year_id, school_id)
    REFERENCES public.school_academic_years(id, school_id) ON DELETE RESTRICT,
  CONSTRAINT school_academic_events_creator_school_fk
    FOREIGN KEY (created_by_membership_id, school_id)
    REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  CONSTRAINT school_academic_events_updater_school_fk
    FOREIGN KEY (updated_by_membership_id, school_id)
    REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.school_academic_event_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_event_id uuid NOT NULL REFERENCES public.school_academic_events(id) ON DELETE CASCADE,
  actor_membership_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('created', 'updated', 'status_changed')),
  previous_snapshot jsonb,
  new_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_academic_event_audit_actor_school_fk
    FOREIGN KEY (actor_membership_id, school_id)
    REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS school_academic_events_school_status_start_idx
  ON public.school_academic_events(school_id, status, starts_at);
CREATE INDEX IF NOT EXISTS school_academic_event_events_event_created_idx
  ON public.school_academic_event_events(academic_event_id, created_at DESC);

ALTER TABLE public.school_academic_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_academic_event_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_academic_events, public.school_academic_event_events FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.school_academic_director_list_events(p_school_id uuid)
RETURNS TABLE (
  id uuid, academic_year_id uuid, academic_year_name text, event_type text,
  title text, description text, division_scopes text[], grade_labels text[],
  subject_name text, rules text, question_count integer, starts_at timestamptz,
  ends_at timestamptz, registration_opens_at timestamptz,
  registration_closes_at timestamptz, status text, created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND 'manage_meetings' = ANY(appointment.permissions)
  ) THEN RAISE EXCEPTION 'Academic Director event-management permission is required'; END IF;

  RETURN QUERY
  SELECT event.id, event.academic_year_id, year.name::text, event.event_type,
    event.title, event.description, event.division_scopes, event.grade_labels,
    event.subject_name, event.rules, event.question_count, event.starts_at,
    event.ends_at, event.registration_opens_at, event.registration_closes_at,
    event.status, event.created_at, event.updated_at
  FROM public.school_academic_events event
  JOIN public.school_academic_years year
    ON year.id = event.academic_year_id AND year.school_id = event.school_id
  WHERE event.school_id = p_school_id
  ORDER BY event.starts_at DESC, event.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_academic_director_save_event(
  p_school_id uuid,
  p_event_id uuid,
  p_academic_year_id uuid,
  p_event_type text,
  p_title text,
  p_description text,
  p_division_scopes text[],
  p_grade_labels text[],
  p_subject_name text,
  p_rules text,
  p_question_count integer,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_registration_opens_at timestamptz,
  p_registration_closes_at timestamptz,
  p_status text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor_membership_id uuid;
  v_event public.school_academic_events%ROWTYPE;
  v_previous jsonb;
  v_new_snapshot jsonb;
  v_new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_school_id IS NULL OR p_academic_year_id IS NULL THEN RAISE EXCEPTION 'School and academic year are required'; END IF;
  SELECT leader.id INTO v_actor_membership_id
  FROM public.school_leadership_appointments appointment
  JOIN public.school_memberships leader
    ON leader.id = appointment.membership_id AND leader.school_id = appointment.school_id
  WHERE appointment.school_id = p_school_id
    AND appointment.position = 'academic_director'
    AND appointment.status = 'active'
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
    AND leader.user_id = auth.uid()
    AND leader.status = 'active'
    AND 'manage_meetings' = ANY(appointment.permissions)
  LIMIT 1;
  IF v_actor_membership_id IS NULL THEN RAISE EXCEPTION 'Active Academic Director event-management permission is required'; END IF;

  IF p_event_type IS NULL OR p_event_type NOT IN ('competition', 'tournament', 'challenge') THEN RAISE EXCEPTION 'Unsupported academic event type'; END IF;
  IF nullif(trim(p_title), '') IS NULL OR length(trim(p_title)) > 160 THEN RAISE EXCEPTION 'A valid event title is required'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('draft', 'scheduled', 'registration_open', 'active', 'completed', 'cancelled') THEN RAISE EXCEPTION 'Unsupported event status'; END IF;
  IF p_ends_at IS NULL OR p_starts_at IS NULL OR p_ends_at <= p_starts_at THEN RAISE EXCEPTION 'Event end must be after event start'; END IF;
  IF p_registration_opens_at IS NOT NULL OR p_registration_closes_at IS NOT NULL THEN
    IF p_registration_opens_at IS NULL OR p_registration_closes_at IS NULL
      OR p_registration_closes_at < p_registration_opens_at
      OR p_registration_closes_at > p_starts_at THEN
      RAISE EXCEPTION 'Registration window must be complete and close no later than event start';
    END IF;
  END IF;
  IF p_question_count IS NOT NULL AND p_question_count NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Question count must be between 1 and 200'; END IF;
  IF COALESCE(cardinality(p_division_scopes), 0) NOT BETWEEN 1 AND 4 OR COALESCE(cardinality(p_grade_labels), 0) < 1 THEN RAISE EXCEPTION 'Choose at least one division and grade'; END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_division_scopes) selected(value)
    WHERE selected.value NOT IN ('kg', 'elementary', 'middle_school', 'high_school')
  ) THEN RAISE EXCEPTION 'An unsupported division was selected'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.school_academic_years WHERE id = p_academic_year_id AND school_id = p_school_id) THEN
    RAISE EXCEPTION 'Academic year does not belong to this school';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(p_grade_labels) selected(value)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.school_division_grade_mappings mapping
      WHERE mapping.school_id = p_school_id
        AND mapping.grade_label = selected.value
        AND mapping.division_scope = ANY(p_division_scopes)
    )
  ) THEN RAISE EXCEPTION 'Every selected grade must be mapped to one of the selected divisions'; END IF;
  IF p_status = 'registration_open' AND (
    p_registration_opens_at IS NULL OR p_registration_closes_at IS NULL
    OR now() < p_registration_opens_at OR now() > p_registration_closes_at
  ) THEN RAISE EXCEPTION 'Registration can only be opened during its configured registration window'; END IF;
  IF p_status = 'active' AND (now() < p_starts_at OR now() >= p_ends_at) THEN RAISE EXCEPTION 'An event can only be active during its scheduled time'; END IF;
  IF p_status = 'completed' AND now() < p_ends_at THEN RAISE EXCEPTION 'An event cannot be completed before its scheduled end'; END IF;

  IF p_event_id IS NULL THEN
    INSERT INTO public.school_academic_events (
      school_id, academic_year_id, event_type, title, description,
      division_scopes, grade_labels, subject_name, rules, question_count,
      starts_at, ends_at, registration_opens_at, registration_closes_at,
      status, created_by_membership_id, updated_by_membership_id
    ) VALUES (
      p_school_id, p_academic_year_id, p_event_type, trim(p_title),
      coalesce(p_description, ''), p_division_scopes, p_grade_labels,
      coalesce(trim(p_subject_name), ''), coalesce(p_rules, ''), p_question_count,
      p_starts_at, p_ends_at, p_registration_opens_at, p_registration_closes_at,
      p_status, v_actor_membership_id, v_actor_membership_id
    ) RETURNING id INTO v_new_id;
    SELECT to_jsonb(event) INTO v_new_snapshot FROM public.school_academic_events event WHERE event.id = v_new_id;
    INSERT INTO public.school_academic_event_events(school_id, academic_event_id, actor_membership_id, event_type, new_snapshot)
    VALUES (p_school_id, v_new_id, v_actor_membership_id, 'created', v_new_snapshot);
    RETURN v_new_id;
  END IF;

  SELECT * INTO v_event
  FROM public.school_academic_events
  WHERE id = p_event_id AND school_id = p_school_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Academic event not found in this school'; END IF;
  v_previous := to_jsonb(v_event);
  UPDATE public.school_academic_events
  SET academic_year_id = p_academic_year_id,
      event_type = p_event_type,
      title = trim(p_title),
      description = coalesce(p_description, ''),
      division_scopes = p_division_scopes,
      grade_labels = p_grade_labels,
      subject_name = coalesce(trim(p_subject_name), ''),
      rules = coalesce(p_rules, ''),
      question_count = p_question_count,
      starts_at = p_starts_at,
      ends_at = p_ends_at,
      registration_opens_at = p_registration_opens_at,
      registration_closes_at = p_registration_closes_at,
      status = p_status,
      updated_by_membership_id = v_actor_membership_id,
      updated_at = now()
  WHERE id = p_event_id
  RETURNING id INTO v_new_id;
  SELECT to_jsonb(event) INTO v_new_snapshot FROM public.school_academic_events event WHERE event.id = v_new_id;
  INSERT INTO public.school_academic_event_events(school_id, academic_event_id, actor_membership_id, event_type, previous_snapshot, new_snapshot)
  VALUES (p_school_id, v_new_id, v_actor_membership_id,
    CASE WHEN v_previous->>'status' IS DISTINCT FROM v_new_snapshot->>'status' THEN 'status_changed' ELSE 'updated' END,
    v_previous, v_new_snapshot);
  RETURN v_new_id;
END;
$$;


CREATE OR REPLACE FUNCTION public.school_academic_director_event_audit(p_school_id uuid, p_event_id uuid)
RETURNS TABLE (
  event_type text,
  actor_name text,
  created_at timestamptz,
  previous_status text,
  new_status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND 'manage_meetings' = ANY(appointment.permissions)
  ) THEN RAISE EXCEPTION 'Academic Director event-management permission is required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.school_academic_events WHERE id = p_event_id AND school_id = p_school_id) THEN
    RAISE EXCEPTION 'Academic event not found in this school';
  END IF;
  RETURN QUERY
  SELECT audit.event_type,
    COALESCE(profile.name, actor.school_username, 'School staff')::text,
    audit.created_at,
    audit.previous_snapshot->>'status',
    audit.new_snapshot->>'status'
  FROM public.school_academic_event_events audit
  JOIN public.school_memberships actor
    ON actor.id = audit.actor_membership_id AND actor.school_id = audit.school_id
  LEFT JOIN public.profiles profile ON profile.id = actor.user_id
  WHERE audit.school_id = p_school_id AND audit.academic_event_id = p_event_id
  ORDER BY audit.created_at DESC
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION public.school_academic_director_event_audit(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_event_audit(uuid,uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.school_academic_director_list_events(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_list_events(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text) TO authenticated;

COMMIT;
