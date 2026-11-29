-- Resolve short room codes without exposing private room rows to non-members.
-- The existing join RPC remains the authority for password, capacity, block,
-- membership, and room-state validation.
create or replace function public.multiplayer_join_room_by_code(
  p_room_code text,
  p_password text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, auth
as $function$
declare
  v_code text;
  v_match_count integer;
  v_room_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  v_code := upper(regexp_replace(coalesce(p_room_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(v_code) <> 8 then
    raise exception 'Room code must be 8 characters';
  end if;

  select count(*)::integer
    into v_match_count
  from public.multiplayer_rooms
  where upper(left(id::text, 8)) = v_code
    and status in ('waiting', 'countdown', 'playing');

  if v_match_count = 0 then
    raise exception 'No active room found for this code';
  end if;
  if v_match_count > 1 then
    raise exception 'Room code matches multiple rooms; ask the host for a direct invite';
  end if;

  select id
    into v_room_id
  from public.multiplayer_rooms
  where upper(left(id::text, 8)) = v_code
    and status in ('waiting', 'countdown', 'playing')
  limit 1;

  perform public.multiplayer_join_room(v_room_id, nullif(btrim(p_password), ''));
  return v_room_id;
end;
$function$;

revoke all on function public.multiplayer_join_room_by_code(text, text) from public, anon;
grant execute on function public.multiplayer_join_room_by_code(text, text) to authenticated;
