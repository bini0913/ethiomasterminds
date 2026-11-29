-- Enforce the host's ready check at the database boundary as well as in the UI.
-- This preserves the existing host authorization, player-count, countdown, and
-- non-host readiness behavior while preventing direct-RPC bypasses.
create or replace function public.multiplayer_set_countdown(p_room_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, auth
as $$
declare
  v_host uuid;
  v_status text;
  v_end timestamptz := clock_timestamp() + interval '5 seconds';
  v_player_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  select host_id, status
    into v_host, v_status
  from public.multiplayer_rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found';
  end if;
  if v_host <> (select auth.uid()) then
    raise exception 'Only the host can start the countdown';
  end if;
  if v_status not in ('waiting', 'countdown') then
    raise exception 'Room is not waiting to start';
  end if;

  select count(*)::integer into v_player_count
  from public.room_players
  where room_id = p_room_id;

  if v_player_count < 2 then
    raise exception 'At least 2 players are required';
  end if;
  if not exists (
    select 1 from public.room_players
    where room_id = p_room_id
      and user_id = v_host
      and coalesce(is_ready, false) = true
  ) then
    raise exception 'Host must be ready before starting';
  end if;
  if exists (
    select 1 from public.room_players
    where room_id = p_room_id
      and user_id <> v_host
      and coalesce(is_ready, false) = false
  ) then
    raise exception 'All other players must be ready';
  end if;

  insert into public.room_state (
    room_id, status, question_started_at, question_ends_at, updated_at
  )
  values (p_room_id, 'starting', clock_timestamp(), v_end, clock_timestamp())
  on conflict (room_id) do update
    set status = 'starting',
        question_started_at = excluded.question_started_at,
        question_ends_at = excluded.question_ends_at,
        updated_at = excluded.updated_at;

  update public.multiplayer_rooms
  set status = 'countdown'
  where id = p_room_id;

  return v_end;
end;
$$;

revoke all on function public.multiplayer_set_countdown(uuid) from public, anon;
grant execute on function public.multiplayer_set_countdown(uuid) to authenticated;
