-- Your own voice (Design 14), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v8@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g8@test.invalid', '{"name":"Guest","lang":"en"}', now(), now()),
  ('d8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'd8@test.invalid', '{"name":"Dana","lang":"en"}', now(), now());
update profiles set is_guest = true where id = 'b8000000-0000-4000-8000-000000000001';

-- 'GUEST' alone has five letters, which pgTAP reads as a SQLSTATE: give both.
select throws_ok($$ select start_voice_clone('b8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'P0001', 'GUEST', 'guests cannot clone a voice');
select throws_ok($$ select start_voice_clone('f8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'NO_PROFILE', 'unknown people cannot');

select lives_ok($$ select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'an attempt starts');
select is((select status from voice_clones where user_id = 'a8000000-0000-4000-8000-000000000001'), 'processing', 'it is processing');

select is(finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001', 'voice-1'), null,
  'the first voice replaces nothing');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), 'voice-1', 'calls now use it');

-- A failed attempt changes nothing else.
select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000004');
select is(finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000004', null), null,
  'a failed attempt returns nothing');
select is((select status from voice_clones where user_id = 'a8000000-0000-4000-8000-000000000001'), 'failed', 'it is failed');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), 'voice-1', 'the old voice stays after a failure');

select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000002');
select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000003');
select throws_ok($$ select finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000002', 'voice-2') $$,
  'SUPERSEDED', 'a replaced attempt does not count');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), 'voice-1',
  'the old voice stays while the new one is processing');
select is(finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000003', 'voice-3'), 'voice-1',
  'a new ready voice hands back the old one to delete');
select ok(exists(select 1 from voice_deletions where voice_id = 'voice-1'), 'the old voice is queued for deletion');

select is(delete_voice_clone('a8000000-0000-4000-8000-000000000001'), 'voice-3', 'deleting hands back the voice id');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), null, 'calls fall back to the standard voice');
select ok(not exists(select 1 from voice_clones where user_id = 'a8000000-0000-4000-8000-000000000001'), 'the attempt row is gone');
select ok(exists(select 1 from voice_deletions where voice_id = 'voice-3'), 'the deleted voice is queued');

-- The deletion queue.
select queue_voice_deletion('voice-x');
select is((select count(*)::int from pending_voice_deletions(10)), 3, 'three voices wait for deletion');
select forget_voice_deletion('voice-1');
select ok(not exists(select 1 from voice_deletions where voice_id = 'voice-1'), 'a deleted voice leaves the queue');

-- Deleting the account: the attempt goes, the voice is queued, and a late finish can't land.
select start_voice_clone('d8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000005');
select finish_voice_clone('d8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000005', 'voice-d');
select start_voice_clone('d8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000006');
select delete_account('d8000000-0000-4000-8000-000000000001');
select ok(exists(select 1 from voice_deletions where voice_id = 'voice-d'), 'a deleted account queues its voice');
select ok(not exists(select 1 from voice_clones where user_id = 'd8000000-0000-4000-8000-000000000001'), 'and drops its attempt');
select throws_ok($$ select finish_voice_clone('d8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000006', 'voice-late') $$,
  'SUPERSEDED', 'a clone finishing after deletion never lands on the tombstone');

set local role anon;
select throws_ok($$ select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000009') $$,
  '42501', null, 'anon cannot run voice functions');
reset role;
set local role authenticated;
select throws_ok($$ select count(*) from voice_clones $$, '42501', null, 'apps cannot read voice clones');

select * from finish();
rollback;
