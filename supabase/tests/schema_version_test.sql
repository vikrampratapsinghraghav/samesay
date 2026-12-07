-- Schema version for /api/ready, run with `supabase test db` (pgTAP). Rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(3);

select cmp_ok(schema_version(), '>=', 1, 'the schema is at least version 1');
select is(has_function_privilege('authenticated', 'public.schema_version()', 'execute'), false,
  'apps cannot ask');
select is(has_function_privilege('anon', 'public.schema_version()', 'execute'), false,
  'signed-out callers cannot ask');

select * from finish();
rollback;
