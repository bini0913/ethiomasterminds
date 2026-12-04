-- Remove the historical authenticated-all profiles read policies.
-- Public profile projections and school-scoped profile access are provided by
-- guarded RPCs and the later relationship-aware policy; these policies must
-- not remain because permissive SELECT policies are ORed together.
DROP POLICY IF EXISTS "Authenticated users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view public profiles" ON public.profiles;
