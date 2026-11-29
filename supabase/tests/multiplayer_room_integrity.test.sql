begin;

create extension if not exists pgtap with schema extensions;

select plan(47);

-- Isolated fixtures; the test transaction rolls back all inserted rows.
-- Room and player foreign keys point at auth.users. Create deterministic users
-- inside this rollback-scoped test transaction. The profile field guard is
-- temporarily disabled because profile creation is outside this fixture’s scope.
alter table public.profiles disable trigger guard_student_profile_updates;
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('a2000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'multiplayer-fixture-1@example.test', 'fixture', now(), '{}'::jsonb, '{"name":"Multiplayer Fixture 1","age":"18"}'::jsonb, now(), now()),
  ('a2000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'multiplayer-fixture-2@example.test', 'fixture', now(), '{}'::jsonb, '{"name":"Multiplayer Fixture 2","age":"18"}'::jsonb, now(), now()),
  ('a2000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'multiplayer-fixture-3@example.test', 'fixture', now(), '{}'::jsonb, '{"name":"Multiplayer Fixture 3","age":"18"}'::jsonb, now(), now())
on conflict (id) do nothing;
-- The feature gate reads profiles.age, not raw auth metadata.
update public.profiles
set age = 18
where id in (
  'a2000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000002',
  'a2000000-0000-4000-8000-000000000003'
);
alter table public.profiles enable trigger guard_student_profile_updates;

insert into public.user_policy_acceptances (user_id, policy_key, policy_version, source)
values
  ('a2000000-0000-4000-8000-000000000001', 'community_terms', '2026-11-24', 'signup'),
  ('a2000000-0000-4000-8000-000000000002', 'community_terms', '2026-11-24', 'signup'),
  ('a2000000-0000-4000-8000-000000000003', 'community_terms', '2026-11-24', 'signup')
on conflict (user_id, policy_key, policy_version) do nothing;

insert into public.multiplayer_rooms (id, name, host_id, max_players, status, has_password)
values
  ('a1000000-0000-4000-8000-000000000001', 'RLS public room', 'a2000000-0000-4000-8000-000000000001', 4, 'waiting', false),
  ('b1000000-0000-4000-8000-000000000002', 'RLS private room', 'a2000000-0000-4000-8000-000000000002', 4, 'waiting', true),
  ('a1000000-0000-4000-8000-000000000003', 'RLS second public room', 'a2000000-0000-4000-8000-000000000003', 4, 'waiting', false);

insert into public.multiplayer_room_secrets (room_id, password_hash)
values (
  'b1000000-0000-4000-8000-000000000002',
  extensions.crypt(encode(extensions.digest('private-pass', 'sha256'), 'hex'), extensions.gen_salt('bf'))
);

-- Seed test-only roster rows independently of the user-facing join guard.
alter table public.room_players disable trigger guardian_room_player_guard;
insert into public.room_players (room_id, user_id, is_ready)
values
  ('a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', true),
  ('a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000002', true),
  ('b1000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002', true),
  ('a1000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000003', true);
alter table public.room_players enable trigger guardian_room_player_guard;

insert into public.room_state (room_id, status, question_index)
values
  ('a1000000-0000-4000-8000-000000000001', 'waiting', 0),
  ('b1000000-0000-4000-8000-000000000002', 'waiting', 0);

-- These are historical fixture rows, not user chat submissions. The RPC/trigger
-- behavior is covered by its dedicated tests; bypass the insert guard only here.
alter table public.room_chat_messages disable trigger guardian_room_chat_guard;
insert into public.room_chat_messages (room_id, user_id, content)
values
  ('a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'room A message'),
  ('b1000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002', 'room B message');
alter table public.room_chat_messages enable trigger guardian_room_chat_guard;

insert into public.quizzes (id, created_by, title, subject, is_approved, difficulty)
values ('a3000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', 'Multiplayer integrity fixture', 'Math', true, 'Medium');

insert into public.questions (id, quiz_id, question_text, options, correct_answer, points, subject, difficulty)
values ('a4000000-0000-4000-8000-000000000001',
        'a3000000-0000-4000-8000-000000000001',
        'Fixture question: choose A',
        '["A","B","C","D"]'::jsonb,
        'A', 10, 'Math', 'Medium');

insert into public.room_questions (room_id, question_id, order_index)
values ('a1000000-0000-4000-8000-000000000001',
        'a4000000-0000-4000-8000-000000000001', 0);

select ok(not has_table_privilege('anon', 'public.room_players', 'select'), 'anon cannot read player rows');
select ok(not has_table_privilege('anon', 'public.room_answers', 'select'), 'anon cannot read answers');
select ok(not has_table_privilege('authenticated', 'public.room_players', 'insert'), 'authenticated cannot directly insert players');
select ok(not has_table_privilege('authenticated', 'public.room_players', 'update'), 'authenticated cannot directly update scores or readiness');
select ok(not has_table_privilege('authenticated', 'public.room_answers', 'insert'), 'authenticated cannot directly insert answers');
select ok(not has_table_privilege('authenticated', 'public.room_answers', 'update'), 'authenticated cannot alter submitted answers');
select ok(not has_table_privilege('authenticated', 'public.room_answers', 'select'), 'authenticated cannot directly read submitted answers');
select ok(not has_table_privilege('anon', 'public.room_chat_messages', 'select'), 'anon cannot read room chat');
select ok(not has_table_privilege('authenticated', 'public.room_questions', 'select'), 'authenticated cannot inspect assigned question rows');
select ok(not has_table_privilege('authenticated', 'public.room_state', 'update'), 'authenticated cannot directly change game state');
select ok(not has_table_privilege('authenticated', 'public.room_chat_messages', 'insert'), 'authenticated must send chat through the RPC');
select ok(has_table_privilege('authenticated', 'public.multiplayer_rooms', 'select'), 'authenticated retains table-level room SELECT for Realtime');
select ok(not has_table_privilege('authenticated', 'public.multiplayer_room_secrets', 'select'), 'authenticated cannot read room password hashes');
select ok(not has_function_privilege('anon', 'public.multiplayer_join_room(uuid,text)', 'execute'), 'anon cannot invoke room join RPC');
select ok(has_function_privilege('authenticated', 'public.multiplayer_join_room(uuid,text)', 'execute'), 'authenticated can use validated room join RPC');
select ok(not has_function_privilege('anon', 'public.multiplayer_join_room_by_code(text,text)', 'execute'), 'anonymous users cannot resolve room codes');
select ok(has_function_privilege('authenticated', 'public.multiplayer_join_room_by_code(text,text)', 'execute'), 'authenticated users can resolve room codes through the validated RPC');
select ok(not exists (
  select 1 from information_schema.columns
  where table_schema = 'public'
    and table_name = 'multiplayer_rooms'
    and column_name = 'password'
), 'room passwords are removed from the exposed room table');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', true);

select is((select count(*)::integer from public.multiplayer_rooms where id = 'a1000000-0000-4000-8000-000000000001'), 1, 'member can read own room');
select is((select count(*)::integer from public.multiplayer_rooms where id = 'b1000000-0000-4000-8000-000000000002'), 0, 'non-member cannot read private room');
select is((select count(*)::integer from public.room_state where room_id = 'b1000000-0000-4000-8000-000000000002'), 0, 'non-member cannot read another room state');
select is((select count(*)::integer from public.room_chat_messages where room_id = 'b1000000-0000-4000-8000-000000000002'), 0, 'non-member cannot read another room chat');
select is((select count(*)::integer from public.room_players where room_id = 'b1000000-0000-4000-8000-000000000002'), 0, 'non-member cannot read another private room roster');
select is((select count(*)::integer from public.multiplayer_rooms where id = 'a1000000-0000-4000-8000-000000000003'), 1, 'authenticated users can discover public rooms');
select is((select count(*)::integer from public.room_players where room_id = 'a1000000-0000-4000-8000-000000000003'), 1, 'public lobby roster remains visible');
select throws_ok(
  'select public.multiplayer_join_room(''b1000000-0000-4000-8000-000000000002'', ''wrong-pass'')',
  'P0001',
  'Incorrect password',
  'incorrect private-room password is rejected'
);
select is(public.multiplayer_join_room('a1000000-0000-4000-8000-000000000003', null), true, 'authenticated player can join a public waiting room');
select throws_ok(
  'select public.multiplayer_join_room_by_code(''A1000000'', ''wrong-pass'')',
  'P0001',
  'Room code matches multiple rooms; ask the host for a direct invite',
  'ambiguous room-code prefixes are rejected rather than joining an arbitrary room'
);
select throws_ok(
  'select public.multiplayer_join_room_by_code(''B1000000'', ''wrong-pass'')',
  'P0001',
  'Incorrect password',
  'private room code resolution still requires the correct passcode'
);
select is(
  public.multiplayer_join_room_by_code('B1000000', 'private-pass'),
  'b1000000-0000-4000-8000-000000000002'::uuid,
  'authenticated player can join a private room by code and passcode'
);
select is(
  (select count(*)::integer from public.room_players where room_id = 'b1000000-0000-4000-8000-000000000002' and user_id = 'a2000000-0000-4000-8000-000000000001'),
  1,
  'code-based room join records membership through the existing join RPC'
);
select is(public.multiplayer_toggle_ready('a1000000-0000-4000-8000-000000000001'), false, 'host can mark themselves not ready before start');
select throws_ok(
  'select public.multiplayer_set_countdown(''a1000000-0000-4000-8000-000000000001'')',
  'P0001',
  'Host must be ready before starting',
  'host cannot bypass the ready check by invoking the countdown RPC directly'
);
select is(public.multiplayer_toggle_ready('a1000000-0000-4000-8000-000000000001'), true, 'host can mark themselves ready before start');
select throws_ok(
  'select public.multiplayer_advance_player(''a1000000-0000-4000-8000-000000000001'')',
  'P0001',
  'Match is not playing',
  'players cannot advance questions before a match starts'
);
select throws_ok(
  'select public.multiplayer_question_payload(''a1000000-0000-4000-8000-000000000001'', 0)',
  'P0001',
  'Match is not playing',
  'question payload cannot be read before a match starts'
);

reset role;
update public.multiplayer_rooms
set status = 'playing', game_mode = 'accuracy', started_at = clock_timestamp()
where id = 'a1000000-0000-4000-8000-000000000001';
update public.room_players
set question_started_at = clock_timestamp()
where room_id = 'a1000000-0000-4000-8000-000000000001'
  and user_id = 'a2000000-0000-4000-8000-000000000001';

update public.multiplayer_rooms
set status = 'playing', game_mode = 'accuracy', started_at = clock_timestamp()
where id = 'b1000000-0000-4000-8000-000000000002';
-- Add the second test-only player while bypassing the user-facing join guard.
alter table public.room_players disable trigger guardian_room_player_guard;
insert into public.room_players (room_id, user_id, is_ready, completed_at)
values ('b1000000-0000-4000-8000-000000000002',
        'a2000000-0000-4000-8000-000000000001', true, null);
alter table public.room_players enable trigger guardian_room_player_guard;
update public.room_players
set completed_at = clock_timestamp() - interval '6 seconds'
where room_id = 'b1000000-0000-4000-8000-000000000002'
  and user_id = 'a2000000-0000-4000-8000-000000000002';

-- User 2 blocks user 1. The two fixture users already share room 1, and user 2
-- is the host/player in private room 2. Room join, reconnect and room chat RPCs
-- must reject the blocked pair even though they execute as SECURITY DEFINER.
insert into public.user_blocks (blocker_id, blocked_id)
values ('a2000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000001');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', true);
select throws_ok(
  'select public.multiplayer_join_room(''b1000000-0000-4000-8000-000000000002'', ''private-pass'')',
  'P0001',
  'This room contains someone you cannot interact with',
  'blocked users cannot join a room containing the other account'
);
select throws_ok(
  'select public.multiplayer_ensure_membership(''b1000000-0000-4000-8000-000000000002'')',
  'P0001',
  'This room contains someone you cannot interact with',
  'blocked users cannot restore membership in a room containing the other account'
);
select throws_ok(
  'select public.multiplayer_join_room(''a1000000-0000-4000-8000-000000000001'', null)',
  'P0001',
  'This room contains someone you cannot interact with',
  'a block added after joining also prevents reconnecting to the shared room'
);
select throws_ok(
  'select public.multiplayer_send_room_message(''a1000000-0000-4000-8000-000000000001'', ''blocked chat'')',
  'P0001',
  'This room contains someone you cannot interact with',
  'blocked users cannot send multiplayer room chat to a shared room'
);
select throws_ok(
  'select public.multiplayer_advance_player(''a1000000-0000-4000-8000-000000000001'')',
  'P0001',
  'Answer the current question or wait for the timer to expire',
  'players cannot skip an unanswered accuracy question'
);
select throws_ok(
  'select public.multiplayer_toggle_ready(''a1000000-0000-4000-8000-000000000001'')',
  'P0001',
  'Room is not accepting readiness changes',
  'readiness cannot change after the match starts'
);
select throws_ok(
  'select public.multiplayer_kick_player(''a1000000-0000-4000-8000-000000000001'', ''a2000000-0000-4000-8000-000000000002'')',
  'P0001',
  'Players can only be removed before the match starts',
  'host cannot kick players after the match starts'
);

reset role;
update public.room_players
set question_started_at = clock_timestamp() - interval '31 seconds'
where room_id = 'a1000000-0000-4000-8000-000000000001'
  and user_id = 'a2000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', true);
select is((public.multiplayer_advance_player('a1000000-0000-4000-8000-000000000001')->>'done')::boolean, true, 'expired unanswered question can advance and complete the player');
select throws_ok(
  'select public.multiplayer_question_payload(''a1000000-0000-4000-8000-000000000001'', 0)',
  'P0001',
  'Question is not assigned to this player',
  'completed players cannot retrieve further question payloads'
);

select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000002', true);
select is(public.multiplayer_finish_game('b1000000-0000-4000-8000-000000000002'), false, 'one finished player cannot end an accuracy match while another player remains');

select set_config('request.jwt.claim.sub', 'a2000000-0000-4000-8000-000000000001', true);
select ok(not exists (
  select 1 from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and (left(p.proname, 12) = 'multiplayer_' or p.proname = 'cleanup_expired_multiplayer_rooms')
    and p.prosecdef
    and not exists (
      select 1
      from unnest(coalesce(p.proconfig, array[]::text[])) as setting
      where replace(setting, '"', '') = 'search_path=pg_catalog, auth'
    )
), 'multiplayer SECURITY DEFINER RPCs use a fixed search path that resolves auth.uid safely');

select * from finish();
rollback;
