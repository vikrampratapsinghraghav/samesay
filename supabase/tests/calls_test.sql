-- Database rules for calls, run with `supabase test db` (pgTAP) against a fresh database built
-- from the migrations. Everything happens in one transaction and is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(21);

-- People: Vikram and Anna chat; Carl chats with Anna and with Vikram; Eve is a stranger.
insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, is_anonymous, created_at, updated_at) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v@test.invalid', '{"name":"Vikram","lang":"en"}', false, now(), now()),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid', '{"name":"Anna","lang":"uz"}', false, now(), now()),
  ('c0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@test.invalid', '{"name":"Carl"}', false, now(), now()),
  ('e0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, '{"name":"Eve"}', true, now(), now());
insert into conversations (id) values
  ('10000000-0000-4000-8000-000000000001'), ('20000000-0000-4000-8000-000000000002'),
  ('30000000-0000-4000-8000-000000000003');
insert into conversation_members values
  ('10000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', now()),
  ('10000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', now()),
  ('20000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', now()),
  ('20000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', now());

-- Profiles are made on sign-in, guests flagged.
select is((select lang from profiles where display_name = 'Anna'), 'uz', 'a profile is created on sign-in with its language');
select is((select is_guest from profiles where display_name = 'Eve'), true, 'an anonymous sign-in is a guest');

-- start_call
select is(
  (select state from start_call('a0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'audio', 'c-aaaaaaaaaaaa', 45, 5)),
  'ringing', 'a new call rings');
select is(
  (select code from start_call('b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'video', 'c-bbbbbbbbbbbb', 45, 5)),
  'c-aaaaaaaaaaaa', 'calling back at the same moment joins the call already ringing');
select is(
  (select state from start_call('c0000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'audio', 'c-cccccccccccc', 45, 5)),
  'busy', 'calling someone already in a call gives a busy record');
select throws_ok(
  $$ select start_call('e0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'audio', 'c-eeeeeeeeeeee', 45, 5) $$,
  'NOT_A_MEMBER', 'a stranger cannot call into a conversation');

-- Stale ring (past its ring time, not yet swept) doesn't block, and the hourly limit holds.
update calls set state = 'ringing', ring_expires_at = now() - interval '1 second' where code = 'c-aaaaaaaaaaaa';
select is(
  (select state from start_call('a0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'audio', 'c-dddddddddddd', 45, 5)),
  'ringing', 'a stale ring the sweep has not reached does not block a new call');
select throws_ok(
  $$ select start_call('c0000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'audio', 'c-ffffffffffff', 45, 1) $$,
  'RING_LIMIT', 'busy calls count toward the hourly ring limit');

-- Translation budget counts only translated calls.
insert into calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at, answered_at, ended_at, seconds, translated) values
  ('c-tttttttttttt', '10000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'audio', 'ended', now(), now() - interval '5 minutes', now(), 300, true),
  ('c-uuuuuuuuuuuu', '10000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'audio', 'ended', now(), now() - interval '5 minutes', now(), 60, false);
select is(translated_seconds_today('a0000000-0000-4000-8000-000000000001'), 300, 'only translated calls count toward the daily budget');

-- Rate limit
select results_eq(
  $$ select take_rate_limit('test:key', 2, 60) from generate_series(1, 3) $$,
  $$ values (1), (0), (-1) $$, 'the rate limit counts down and goes negative past the limit');

-- Phone registration
select register_device('a0000000-0000-4000-8000-000000000001', repeat('a', 64), 'iphone-1', 'ios', 'voip', 'production');
select throws_ok(
  $$ select register_device('c0000000-0000-4000-8000-000000000001', repeat('a', 64), 'other-phone', 'ios', 'voip', 'production') $$,
  'TOKEN_TAKEN', 'another install cannot take a registered push token');
select register_device('c0000000-0000-4000-8000-000000000001', repeat('a', 64), 'iphone-1', 'ios', 'voip', 'production');
select is((select user_id from device_tokens where token = repeat('a', 64)), 'c0000000-0000-4000-8000-000000000001'::uuid,
  'the same install signing in to another account takes its token along');
select register_device('c0000000-0000-4000-8000-000000000001', repeat('b', 64), 'iphone-1', 'ios', 'voip', 'production');
select is((select count(*) from device_tokens where device_id = 'iphone-1')::int, 1, 'a new token for the same install replaces the old one');
select register_device('c0000000-0000-4000-8000-000000000001', repeat('c', 64), 'iphone-1', 'ios', 'apns', 'production');
select is((select count(*) from device_tokens where device_id = 'iphone-1')::int, 2,
  'an iPhone keeps its ringing token and its notification token side by side');
select register_device('c0000000-0000-4000-8000-000000000001', repeat(n::text, 64), 'phone-' || n, 'android', 'fcm', 'production')
from generate_series(1, 6) n;
select is((select count(distinct device_id) from device_tokens where user_id = 'c0000000-0000-4000-8000-000000000001')::int, 5, 'each person keeps their 5 most recent phones');

-- A call Anna is not part of.
insert into calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at, answered_at, ended_at, seconds) values
  ('c-vcvcvcvcvcvc', '30000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'audio', 'ended', now(), now() - interval '1 minute', now(), 60);

-- Row-level security, as Anna (signed in).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select ok((select count(*) from calls) > 0, 'Anna sees calls she is in');
select is(
  (select count(*) from calls where caller_id <> 'b0000000-0000-4000-8000-000000000001' and callee_id <> 'b0000000-0000-4000-8000-000000000001')::int,
  0, 'Anna sees no call she is not in');
select is((select count(*) from device_tokens)::int, 0, 'apps cannot read push tokens');
select throws_ok(
  $$ select voice_id from profiles $$,
  '42501', null, 'apps cannot read cloned voice ids');
select throws_ok(
  $$ insert into calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at)
     values ('c-zzzzzzzzzzzz', '10000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'audio', 'ringing', now()) $$,
  '42501', null, 'apps cannot write calls');
select throws_ok(
  $$ select start_call('b0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'audio', 'c-yyyyyyyyyyyy', 45, 5) $$,
  '42501', null, 'apps cannot call server-only functions');

select * from finish();
rollback;
