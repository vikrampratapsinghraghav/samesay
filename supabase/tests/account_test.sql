-- Database rules for your account (Design 10), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(25);

insert into auth.users (id, instance_id, aud, role, phone, raw_user_meta_data, created_at, updated_at) values
  ('a1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '998901234567', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, '{"name":"Anna","lang":"uz"}', now(), now());

-- my_profile
select is((select phone from my_profile('a1000000-0000-4000-8000-000000000001')), '+998901234567',
  'my_profile gives the phone number in E.164');
select is((select phone from my_profile('b1000000-0000-4000-8000-000000000001')), null,
  'no phone number (guest) is null');
select is((select has_voice from my_profile('a1000000-0000-4000-8000-000000000001')), false,
  'has_voice is false without a cloned voice');
select is((select username_changed_at from my_profile('a1000000-0000-4000-8000-000000000001')), null,
  'a new account never changed its username');

-- set_username
select lives_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram') $$,
  'the first change away from the placeholder is allowed');
select is((select username from profiles where id = 'a1000000-0000-4000-8000-000000000001'), 'vikram',
  'the username is saved');
select lives_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram') $$,
  'the same name again changes nothing');
-- Picking a name at sign-up (away from the placeholder) doesn't start the 30-day clock.
select is((select username_changed_at from profiles where id = 'a1000000-0000-4000-8000-000000000001'), null,
  'leaving the placeholder does not start the clock');
select lives_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram1') $$,
  'the first real change is allowed');
select isnt((select username_changed_at from profiles where id = 'a1000000-0000-4000-8000-000000000001'), null,
  'the first real change starts the clock');
select throws_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram2') $$,
  'TOO_SOON', 'a second change within 30 days is refused');
select throws_ok($$ select set_username('b1000000-0000-4000-8000-000000000001', 'vikram1') $$,
  'USERNAME_TAKEN', 'a name someone else has is refused');
select throws_ok($$ select set_username('b1000000-0000-4000-8000-000000000001', 'u0123456789ab') $$,
  'USERNAME_INVALID', 'placeholder-looking names are refused');
select throws_ok($$ select set_username('b1000000-0000-4000-8000-000000000001', 'Anna!') $$,
  'USERNAME_INVALID', 'badly shaped names are refused');
update profiles set username_changed_at = now() - interval '31 days'
where id = 'a1000000-0000-4000-8000-000000000001';
select lives_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram2') $$,
  'after 30 days the name can change again');

-- peek_rate_limit
select take_rate_limit('test-peek', 100, 60, 30);
select is(peek_rate_limit('test-peek', 100, 60), 70, 'peek shows what is left without spending');

-- Server only
select is(has_function_privilege('authenticated', 'public.set_username(uuid, text)', 'execute'), false,
  'apps cannot call set_username');

-- delete_account: messages, tokens and the auth user go; the profile stays as a blank tombstone.
reset role;
create temp table del_chat as
  select open_conversation('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001') as id;
insert into messages (conversation_id, sender_id, client_id, body, lang, translation_status) values
  ((select id from del_chat), 'a1000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Mine', 'en', 'none'),
  ((select id from del_chat), 'b1000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Hers', 'uz', 'none');
insert into calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at, ended_at, seconds)
values ('c-dddddddddddd', (select id from del_chat), 'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'audio', 'ended', now(), now(), 5);
insert into device_tokens (token, user_id, device_id, platform, kind, environment)
values (repeat('a', 64), 'a1000000-0000-4000-8000-000000000001', 'iphone', 'ios', 'voip', 'sandbox');
select delete_account('a1000000-0000-4000-8000-000000000001');

select is((select count(*) from messages where sender_id = 'a1000000-0000-4000-8000-000000000001')::int, 0,
  'the messages you sent are deleted');
select is((select count(*) from messages where sender_id = 'b1000000-0000-4000-8000-000000000001')::int, 1,
  'the other person keeps their own messages');
select is((select count(*) from device_tokens where user_id = 'a1000000-0000-4000-8000-000000000001')::int, 0,
  'your push tokens are deleted');
select is((select count(*) from auth.users where id = 'a1000000-0000-4000-8000-000000000001')::int, 0,
  'the auth user is deleted, so the phone number is free');
select is((select display_name from profiles where id = 'a1000000-0000-4000-8000-000000000001'), 'Deleted account',
  'the profile stays as "Deleted account"');
select is((select count(*) from calls where code = 'c-dddddddddddd')::int, 1,
  'the other person keeps the call in their history');
select is((select count(*) from my_profile('a1000000-0000-4000-8000-000000000001'))::int, 0,
  'a deleted account has no profile to show');
select throws_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram9') $$,
  'NO_PROFILE', 'a deleted account cannot take a username');

select * from finish();
rollback;
