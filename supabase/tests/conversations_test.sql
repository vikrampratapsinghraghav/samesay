-- Database rules for chats, run with `supabase test db` (pgTAP). Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.invalid', '{"name":"Anna","lang":"uz"}', now(), now()),
  ('e0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e@test.invalid', '{"name":"Eve"}', now(), now());

-- One chat per pair, whoever opens it.
create temp table chat as
  select open_conversation('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001') as id;
grant select on chat to public;
select is(
  open_conversation('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001'),
  (select id from chat), 'opening the chat from either side gives the same chat');
select is((select count(*) from conversation_members where conversation_id = (select id from chat))::int, 2,
  'a new chat has both people as members');
select throws_ok(
  $$ select open_conversation('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001') $$,
  'SELF_CHAT', 'nobody can open a chat with themselves');

-- Messages: one per client id, translation consistent with its status.
insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
values ((select id from chat), 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'See you at 7', 'en', 'pending');
select throws_ok(
  $$ insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
     values ((select id from chat), 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'See you at 7', 'en', 'pending') $$,
  '23505', null, 'the same client id can never make a second message');
select throws_ok(
  $$ insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
     values ((select id from chat), 'a0000000-0000-4000-8000-000000000001', gen_random_uuid(), repeat('x', 2001), 'en', 'none') $$,
  '23514', null, 'messages longer than 2,000 characters are refused');
select throws_ok(
  $$ insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status)
     values ((select id from chat), 'a0000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Hi', 'en', 'done') $$,
  '23514', null, 'a message marked translated must carry its translation');

-- Chat list: latest message and unread count.
select is((select last_body from my_conversations('b0000000-0000-4000-8000-000000000001')), 'See you at 7',
  'the chat list shows the latest message');
select is((select unread from my_conversations('b0000000-0000-4000-8000-000000000001')), 1,
  'a message from the other person is unread until read');
select is((select unread from my_conversations('a0000000-0000-4000-8000-000000000001')), 0,
  'your own messages never count as unread');
update conversation_members set last_read_at = now()
where conversation_id = (select id from chat) and user_id = 'b0000000-0000-4000-8000-000000000001';
select is((select unread from my_conversations('b0000000-0000-4000-8000-000000000001')), 0,
  'reading clears the unread count');

select is((select other_read_at from my_conversations('a0000000-0000-4000-8000-000000000001')) is not null, true,
  'the sender sees how far the other person has read');
insert into calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at, ended_at, seconds)
values ('c-hhhhhhhhhhhh', (select id from chat), 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'audio', 'missed', now(), now(), 0);
select is((select last_call_caller_id from my_conversations('a0000000-0000-4000-8000-000000000001')),
  'b0000000-0000-4000-8000-000000000001'::uuid, 'the chat list says who placed the last call');

-- Row-level security.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*) from messages)::int, 1, 'a member reads the chat');
select set_config('request.jwt.claims', '{"sub":"e0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*) from messages)::int, 0, 'someone outside the chat reads nothing');

select * from finish();
rollback;
