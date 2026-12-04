-- Admins (Design 13), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(7);

insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at) values
  ('a6000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'v6@test.invalid', '{"name":"Vikram","lang":"en"}', now(), now()),
  ('b6000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a6@test.invalid', '{"name":"Anna","lang":"uz"}', now(), now());

insert into admins (user_id) values ('a6000000-0000-4000-8000-000000000001');
select is(is_admin('a6000000-0000-4000-8000-000000000001'), true, 'a listed person is an admin');
select is(is_admin('b6000000-0000-4000-8000-000000000001'), false, 'anyone else is not');
update profiles set deleted_at = now() where id = 'a6000000-0000-4000-8000-000000000001';
select is(is_admin('a6000000-0000-4000-8000-000000000001'), false, 'a deleted account is not an admin');
insert into admins (user_id) values ('b6000000-0000-4000-8000-000000000001');
update profiles set is_guest = true where id = 'b6000000-0000-4000-8000-000000000001';
select is(is_admin('b6000000-0000-4000-8000-000000000001'), false, 'a guest is never an admin');

select is(has_function_privilege('authenticated', 'public.is_admin(uuid)', 'execute'), false,
  'apps cannot ask');
select is(has_function_privilege('anon', 'public.is_admin(uuid)', 'execute'), false,
  'signed-out callers cannot ask');
set local role authenticated;
select throws_ok($$ select count(*) from admins $$, '42501', null, 'apps cannot read the admin list');

select * from finish();
rollback;
