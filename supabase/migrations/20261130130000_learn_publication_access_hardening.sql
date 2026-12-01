-- Learn v3 security correction: expose only the curated published views, never raw snapshot rows.
-- The views intentionally run with their owner privileges so students can read the
-- filtered projection while the underlying publication history remains inaccessible.
BEGIN;

REVOKE ALL ON TABLE public.learn_content_publications
  FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS learn_content_publications_authenticated_read
  ON public.learn_content_publications;

ALTER VIEW public.learn_published_curricula SET (security_invoker = false);
ALTER VIEW public.learn_published_units SET (security_invoker = false);
ALTER VIEW public.learn_published_topics SET (security_invoker = false);
ALTER VIEW public.learn_published_lessons SET (security_invoker = false);

REVOKE ALL ON TABLE
  public.learn_published_curricula,
  public.learn_published_units,
  public.learn_published_topics,
  public.learn_published_lessons
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.learn_published_curricula,
  public.learn_published_units,
  public.learn_published_topics,
  public.learn_published_lessons
TO authenticated;

COMMENT ON VIEW public.learn_published_curricula IS
  'Restricted student-facing projection of current published curriculum snapshots. Raw publication history is not directly accessible.';
COMMENT ON VIEW public.learn_published_units IS
  'Restricted student-facing projection of current published unit snapshots. Raw publication history is not directly accessible.';
COMMENT ON VIEW public.learn_published_topics IS
  'Restricted student-facing projection of current published topic snapshots. Raw publication history is not directly accessible.';
COMMENT ON VIEW public.learn_published_lessons IS
  'Restricted student-facing projection of current published lesson snapshots. Raw publication history is not directly accessible.';

COMMIT;
