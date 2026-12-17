-- The sweep timer runs every minute and only the scheduler can call it. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

select is((select schedule from cron.job where jobname = 'call-sweep'), '* * * * *',
  'the sweep runs every minute');
select is(has_function_privilege('anon', 'public.call_sweep()', 'execute'), false,
  'signed-out callers cannot trigger it');
select is(has_function_privilege('authenticated', 'public.call_sweep()', 'execute'), false,
  'signed-in people cannot trigger it');
select lives_ok($$ select public.call_sweep() $$, 'does nothing without its Vault secrets');

select * from finish();
rollback;
