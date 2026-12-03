-- Database rules for operations (Design 13), run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

select lives_ok($$ select set_feature('calls', false, 'a4000000-0000-4000-8000-000000000001') $$,
  'an admin can switch a feature off');
select is((select enabled from feature_switches where name = 'calls'), false, 'the switch is stored');
select lives_ok($$ select set_feature('calls', true, 'a4000000-0000-4000-8000-000000000001') $$,
  'and on again');
select is((select count(*) from feature_switches)::int, 1, 'one row per switch');
select throws_ok($$ select set_feature('teleport', true, 'a4000000-0000-4000-8000-000000000001') $$,
  '23514', null, 'unknown switches are refused');

insert into admin_audit (admin_id, action, target) values ('a4000000-0000-4000-8000-000000000001', 'usage.read', null);
select throws_ok($$ delete from admin_audit $$, 'AUDIT_APPEND_ONLY', 'the audit log cannot be deleted');
select throws_ok($$ update admin_audit set action = 'x' $$, 'AUDIT_APPEND_ONLY', 'the audit log cannot be changed');

select is((select count(*) from admin_usage(7))::int, 7, 'usage has one row per day');
select is((select count(*) from admin_usage(1000))::int, 90, 'usage covers at most 90 days');

set local role authenticated;
select throws_ok($$ select count(*) from admin_audit $$, '42501', null, 'apps cannot read the audit log');

select * from finish();
rollback;
