-- Database rules for last seen (Design 12), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a3000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v3@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b3000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a3@test.invalid', '{"name":"Anna","lang":"uz"}', now(), now());
select open_conversation('a3000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001');

select touch_last_seen('b3000000-0000-4000-8000-000000000001');
select isnt((select last_seen_at from profiles where id = 'b3000000-0000-4000-8000-000000000001'), null,
  'touch_last_seen records when someone was last seen');

update profiles set last_seen_at = now() - interval '30 seconds' where id = 'b3000000-0000-4000-8000-000000000001';
create temp table seen as select last_seen_at from profiles where id = 'b3000000-0000-4000-8000-000000000001';
select touch_last_seen('b3000000-0000-4000-8000-000000000001');
select is((select last_seen_at from profiles where id = 'b3000000-0000-4000-8000-000000000001'), (select last_seen_at from seen),
  'within a minute nothing is written again');

update profiles set last_seen_at = now() - interval '2 minutes' where id = 'b3000000-0000-4000-8000-000000000001';
select touch_last_seen('b3000000-0000-4000-8000-000000000001');
select ok((select last_seen_at from profiles where id = 'b3000000-0000-4000-8000-000000000001') > now() - interval '5 seconds',
  'after a minute it moves forward');

select is((select other_last_seen_at from my_conversations('a3000000-0000-4000-8000-000000000001')),
  (select last_seen_at from profiles where id = 'b3000000-0000-4000-8000-000000000001'),
  'the chat list says when the other person was last seen');

select is(has_function_privilege('authenticated', 'public.touch_last_seen(uuid)', 'execute'), false,
  'apps cannot call touch_last_seen');

select * from finish();
rollback;
