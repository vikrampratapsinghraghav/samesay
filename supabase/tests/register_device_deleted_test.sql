-- Deleted accounts can't register phones, run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(3);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a7000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v7@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now());

select lives_ok(
  $$ select register_device('a7000000-0000-4000-8000-000000000001', repeat('a', 64), 'iphone-7', 'ios', 'voip', 'production') $$,
  'a live account registers a phone');
update profiles set deleted_at = now() where id = 'a7000000-0000-4000-8000-000000000001';
select throws_ok(
  $$ select register_device('a7000000-0000-4000-8000-000000000001', repeat('b', 64), 'iphone-7', 'ios', 'apns', 'production') $$,
  'NO_PROFILE', 'a deleted account cannot');

select is(has_function_privilege('anon', 'public.register_device(uuid, text, text, text, text, text)', 'execute'), false,
  'signed-out callers cannot register phones');

select * from finish();
rollback;
