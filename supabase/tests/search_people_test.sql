-- People search by name or username (ids differ early: the placeholder username uses the first
-- 29 hex digits), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

insert into auth.users (id, instance_id, aud, role, email, phone, raw_user_meta_data, created_at, updated_at) values
  ('a8100000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's1@test.invalid', '971500000091', '{"name":"Viewer","lang":"en"}', now(), now()),
  ('a8200000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's2@test.invalid', '971500000092', '{"name":"Zarina Karimova","lang":"uz"}', now(), now()),
  ('a8300000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's3@test.invalid', null, '{"name":"Zafar","lang":"uz"}', now(), now()),
  ('a8400000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's4@test.invalid', null, '{"name":"Zamira","lang":"uz"}', now(), now()),
  ('a8500000-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 's5@test.invalid', null, '{"name":"Zuhra","lang":"uz"}', now(), now());

update profiles set username = 'viewer_s' where id = 'a8100000-0000-4000-8000-000000000001';
update profiles set username = 'zarina_k' where id = 'a8200000-0000-4000-8000-000000000002';
update profiles set username = 'zafar_t' where id = 'a8300000-0000-4000-8000-000000000003';
update profiles set username = 'zamira_x' where id = 'a8400000-0000-4000-8000-000000000004';
update profiles set username = 'zuhra_q' where id = 'a8500000-0000-4000-8000-000000000005';

select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'zar', 10)),
  1, 'a username prefix finds the person');
select is((select username from search_people('a8100000-0000-4000-8000-000000000001', 'karim', 10)),
  'zarina_k', 'a word of the name finds them too');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'za', 10)),
  0, 'fewer than 3 characters finds nobody');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', '9715', 10)),
  0, 'a phone number finds nobody');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'vie', 10)),
  0, 'you never find yourself');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'z_r', 10)),
  0, 'an underscore is matched literally, not as a wildcard');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'zam', 10)),
  1, 'before any block, Zamira is found');

insert into blocks (blocker_id, blocked_id) values
  ('a8100000-0000-4000-8000-000000000001', 'a8300000-0000-4000-8000-000000000003'),
  ('a8400000-0000-4000-8000-000000000004', 'a8100000-0000-4000-8000-000000000001');
update profiles set deleted_at = now() where id = 'a8500000-0000-4000-8000-000000000005';
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'zam', 10)),
  0, 'someone who blocked you is hidden');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'zaf', 10)),
  0, 'someone you blocked is hidden');
select is((select count(*)::int from search_people('a8100000-0000-4000-8000-000000000001', 'zuh', 10)),
  0, 'deleted accounts are hidden');

select is(has_function_privilege('authenticated', 'public.search_people(uuid, text, integer)', 'execute'), false,
  'apps cannot call it directly');

select * from finish();
rollback;
