-- Stale pending translations (Design 12), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(7);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a5000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v5@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b5000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a5@test.invalid', '{"name":"Anna","lang":"uz"}', now(), now());
create temp table chat5 as
  select open_conversation('a5000000-0000-4000-8000-000000000001', 'b5000000-0000-4000-8000-000000000001') as id;

insert into messages (id, conversation_id, sender_id, client_id, body, lang, translation_status)
values ('d5000000-0000-4000-8000-000000000001', (select id from chat5), 'a5000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Hi', 'en', 'pending');
select isnt((select pending_since from messages where id = 'd5000000-0000-4000-8000-000000000001'), null,
  'a pending message is stamped');

select is(fail_stale_translations(now() - interval '5 minutes'), 0, 'a fresh pending message is left alone');
select is(fail_stale_translations(now() + interval '1 second'), 1, 'an old pending message is swept');
select is((select translation_status from messages where id = 'd5000000-0000-4000-8000-000000000001'), 'failed',
  'and becomes failed');
select is((select pending_since from messages where id = 'd5000000-0000-4000-8000-000000000001'), null,
  'leaving pending clears the stamp');

select is(has_function_privilege('authenticated', 'public.fail_stale_translations(timestamptz)', 'execute'), false,
  'apps cannot sweep');

select is(has_function_privilege('anon', 'public.fail_stale_translations(timestamptz)', 'execute'), false,
  'signed-out callers cannot sweep');

select * from finish();
rollback;
