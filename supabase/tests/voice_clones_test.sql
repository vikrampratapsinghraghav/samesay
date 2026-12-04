-- Your own voice (Design 14), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v8@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b8000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g8@test.invalid', '{"name":"Guest","lang":"en"}', now(), now());
update profiles set is_guest = true where id = 'b8000000-0000-4000-8000-000000000001';

select throws_ok($$ select start_voice_clone('b8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'GUEST', 'guests cannot clone a voice');
select throws_ok($$ select start_voice_clone('f8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'NO_PROFILE', 'unknown people cannot');

select lives_ok($$ select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001') $$,
  'an attempt starts');
select is((select status from voice_clones where user_id = 'a8000000-0000-4000-8000-000000000001'), 'processing', 'it is processing');

select is(finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000001', 'voice-1'), null,
  'the first voice replaces nothing');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), 'voice-1', 'calls now use it');

select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000002');
select start_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000003');
select throws_ok($$ select finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000002', 'voice-2') $$,
  'SUPERSEDED', 'a replaced attempt does not count');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), 'voice-1',
  'the old voice stays while the new one is processing');
select is(finish_voice_clone('a8000000-0000-4000-8000-000000000001', 'c8000000-0000-4000-8000-000000000003', 'voice-3'), 'voice-1',
  'a new ready voice hands back the old one to delete');

select is(delete_voice_clone('a8000000-0000-4000-8000-000000000001'), 'voice-3', 'deleting hands back the voice id');
select is((select voice_id from profiles where id = 'a8000000-0000-4000-8000-000000000001'), null, 'calls fall back to the standard voice');

set local role authenticated;
select throws_ok($$ select count(*) from voice_clones $$, '42501', null, 'apps cannot read voice clones');

select * from finish();
rollback;
