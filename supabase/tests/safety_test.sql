-- Database rules for blocking and reporting (Design 11), run with `supabase test db`. Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a2000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v2@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b2000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a2@test.invalid', '{"name":"Anna","lang":"uz"}', now(), now()),
  ('e2000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e2@test.invalid', '{"name":"Eve"}', now(), now());

create temp table safety_chat as
  select open_conversation('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001') as id;
insert into messages (id, conversation_id, sender_id, client_id, body, lang, translation_status)
values ('d2000000-0000-4000-8000-000000000001', (select id from safety_chat), 'b2000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Buy now', 'uz', 'none');

-- block_user
select throws_ok($$ select block_user('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001') $$,
  'SELF_BLOCK', 'nobody can block themselves');
select throws_ok($$ select block_user('a2000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001') $$,
  'NO_PROFILE', 'blocking an unknown person is refused');
select lives_ok($$ select block_user('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001') $$,
  'you can block someone');
select lives_ok($$ select block_user('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001') $$,
  'blocking again changes nothing');
select is((select count(*) from blocks)::int, 1, 'one row per pair and direction');

-- No contact either way while blocked.
select throws_ok(
  $$ insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
     values ((select id from safety_chat), 'b2000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Hi', 'uz', 'none') $$,
  'BLOCKED', 'the blocked person cannot message you');
select throws_ok(
  $$ insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
     values ((select id from safety_chat), 'a2000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Hi', 'en', 'none') $$,
  'BLOCKED', 'you cannot message someone you blocked');
select throws_ok(
  $$ select start_call('b2000000-0000-4000-8000-000000000001', (select id from safety_chat), 'audio', 'c-bbbbbbbbbbbb', 30, 5) $$,
  'BLOCKED', 'the blocked person cannot call you');
delete from conversation_members where conversation_id = (select id from safety_chat);
delete from conversations where id = (select id from safety_chat);
select throws_ok(
  $$ select open_conversation('b2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001') $$,
  'BLOCKED', 'the blocked person cannot open a new chat with you');
delete from blocks;
select lives_ok(
  $$ select open_conversation('b2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001') $$,
  'after unblocking, a chat opens again');

-- Deleted accounts can't be reached.
update profiles set deleted_at = now() where id = 'e2000000-0000-4000-8000-000000000001';
select throws_ok(
  $$ select open_conversation('a2000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001') $$,
  'BLOCKED', 'nobody can open a chat with a deleted account');

-- file_report
insert into messages (id, conversation_id, sender_id, client_id, body, lang, translation_status)
values ('d2000000-0000-4000-8000-000000000002',
  (select conversation_id from conversation_members where user_id = 'b2000000-0000-4000-8000-000000000001' limit 1),
  'b2000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Spam', 'uz', 'none');
select isnt(
  file_report('a2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001',
    'd2000000-0000-4000-8000-000000000002', 'spam', '  sells things  '),
  null, 'a report about a message in your chat is filed');
select is((select note from reports limit 1), 'sells things', 'the note is trimmed');
select throws_ok(
  $$ select file_report('e2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001',
       'd2000000-0000-4000-8000-000000000002', 'spam', null) $$,
  'NO_MESSAGE', 'nobody can report a message from a chat they are not in');
select throws_ok(
  $$ select file_report('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001', null, 'other', null) $$,
  'SELF_REPORT', 'nobody can report themselves');

-- Server only
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select count(*) from blocks $$, '42501', null, 'apps cannot read blocks');

select * from finish();
rollback;
