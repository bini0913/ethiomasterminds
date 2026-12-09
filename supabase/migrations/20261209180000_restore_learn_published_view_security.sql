-- Restore the intended owner-privileged projection behavior for student-facing Learn views.
-- These views expose only published snapshots; authenticated users must not receive
-- direct access to the internal publication history table.
BEGIN;

ALTER VIEW public.learn_published_curricula SET (security_invoker = false);
ALTER VIEW public.learn_published_units SET (security_invoker = false);
ALTER VIEW public.learn_published_topics SET (security_invoker = false);
ALTER VIEW public.learn_published_lessons SET (security_invoker = false);

COMMIT;
