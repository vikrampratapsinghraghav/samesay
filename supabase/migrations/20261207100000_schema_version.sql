-- /api/ready compares this with the code's REQUIRED_SCHEMA_VERSION (backend/src/data/database.ts)
-- and fails while the database is behind. A migration the code depends on bumps both.
-- 1 = everything through 20261204120000_voice_clones.sql.
create function public.schema_version() returns integer
language sql immutable security definer set search_path = '' as $$
  select 1
$$;
revoke all on function public.schema_version() from public, anon, authenticated;
grant execute on function public.schema_version() to service_role;
