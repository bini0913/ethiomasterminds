-- School Teacher Part 10: guarded task completion, task history and scoped progress signals.
BEGIN;

CREATE TABLE IF NOT EXISTS public.school_staff_task_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  task_id uuid NOT NULL,
  actor_membership_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('created','started','submitted','verified','returned','cancelled','response_updated')),
  previous_status text,
  new_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, school_id)
    REFERENCES public.school_staff_tasks(id, school_id) ON DELETE CASCADE,
  FOREIGN KEY (actor_membership_id, school_id)
    REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS school_staff_task_events_task_idx
  ON public.school_staff_task_events(task_id, created_at DESC);

ALTER TABLE public.school_staff_task_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS school_staff_task_events_read ON public.school_staff_task_events;
CREATE POLICY school_staff_task_events_read ON public.school_staff_task_events
  FOR SELECT TO authenticated USING (public.school_can_view_staff_task(task_id));

REVOKE ALL ON TABLE public.school_staff_task_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.school_staff_task_events TO authenticated;

CREATE OR REPLACE FUNCTION public.school_record_staff_task_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid;
  v_event_type text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_actor := public.school_my_membership_id(NEW.school_id);
    INSERT INTO public.school_staff_task_events(
      school_id, task_id, actor_membership_id, event_type, new_status
    ) VALUES (NEW.school_id, NEW.id, v_actor, 'created', NEW.status);
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    v_event_type := CASE NEW.status
      WHEN 'in_progress' THEN 'started'
      WHEN 'submitted' THEN 'submitted'
      WHEN 'verified' THEN 'verified'
      WHEN 'returned' THEN 'returned'
      WHEN 'cancelled' THEN 'cancelled'
      ELSE NULL
    END;
  ELSIF OLD.response IS DISTINCT FROM NEW.response THEN
    v_event_type := 'response_updated';
  ELSE
    RETURN NEW;
  END IF;

  v_actor := public.school_my_membership_id(NEW.school_id);
  IF v_event_type IS NOT NULL THEN
    INSERT INTO public.school_staff_task_events(
      school_id, task_id, actor_membership_id, event_type, previous_status, new_status
    ) VALUES (NEW.school_id, NEW.id, v_actor, v_event_type, OLD.status, NEW.status);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_staff_task_event_record ON public.school_staff_tasks;
CREATE TRIGGER school_staff_task_event_record
  AFTER INSERT OR UPDATE OF status, response ON public.school_staff_tasks
  FOR EACH ROW EXECUTE FUNCTION public.school_record_staff_task_event();

CREATE OR REPLACE FUNCTION public.school_teacher_update_assigned_task(
  p_task_id uuid,
  p_status text,
  p_response text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_task public.school_staff_tasks%ROWTYPE;
  v_actor uuid;
  v_response text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  SELECT * INTO v_task
  FROM public.school_staff_tasks
  WHERE id = p_task_id
  FOR UPDATE;

  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Assigned task was not found';
  END IF;

  v_actor := public.school_my_membership_id(v_task.school_id);
  IF v_actor IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.school_memberships teacher
    WHERE teacher.id = v_actor
      AND teacher.school_id = v_task.school_id
      AND teacher.user_id = auth.uid()
      AND teacher.school_role = 'teacher'
      AND teacher.status = 'active'
  ) THEN
    RAISE EXCEPTION 'An active School Teacher membership is required';
  END IF;

  IF v_task.assigned_to_membership_id <> v_actor THEN
    RAISE EXCEPTION 'Teacher can update only tasks assigned to their membership';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('in_progress', 'submitted')
     OR v_task.status NOT IN ('open', 'in_progress', 'returned') THEN
    RAISE EXCEPTION 'Task cannot make the requested transition';
  END IF;

  v_response := nullif(trim(coalesce(p_response, '')), '');
  IF v_response IS NOT NULL AND char_length(v_response) > 4000 THEN
    RAISE EXCEPTION 'Task response must be 4000 characters or fewer';
  END IF;
  IF p_status = 'submitted' AND (v_response IS NULL OR char_length(v_response) < 3) THEN
    RAISE EXCEPTION 'Add a meaningful response before submitting the task';
  END IF;

  UPDATE public.school_staff_tasks
  SET status = p_status,
      response = v_response,
      updated_at = now()
  WHERE id = p_task_id;

  RETURN p_task_id;
END;
$$;

REVOKE ALL ON FUNCTION public.school_record_staff_task_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_teacher_update_assigned_task(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_update_assigned_task(uuid,text,text) TO authenticated;

COMMIT;
