-- Database rules for your account (Design 10), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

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
select throws_ok($$ select set_username('a1000000-0000-4000-8000-000000000001', 'vikram2') $$,
  'TOO_SOON', 'a second change within 30 days is refused');
select throws_ok($$ select set_username('b1000000-0000-4000-8000-000000000001', 'vikram') $$,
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

select * from finish();
rollback;
