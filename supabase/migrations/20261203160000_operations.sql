-- Operations (Design 13): kill switches, the admin audit log and the usage view.
-- Server only: RLS on, no policies, functions granted to service_role alone.

create table public.feature_switches (
  name text primary key check (name in ('calls', 'translation', 'voice_cloning')),
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.admin_audit (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  action text not null check (char_length(action) between 1 and 60),
  target text check (char_length(target) <= 200),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_newest on public.admin_audit (created_at desc);

alter table public.feature_switches enable row level security;
alter table public.admin_audit enable row level security;
revoke all on public.feature_switches, public.admin_audit from anon, authenticated;

-- The audit log is append-only, even for the server.
create function private.refuse_audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'AUDIT_APPEND_ONLY';
end $$;
create trigger append_only before update or delete on public.admin_audit
for each row execute function private.refuse_audit_change();

create function public.set_feature(p_name text, p_enabled boolean, p_admin uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.feature_switches (name, enabled, updated_at, updated_by)
  values (p_name, p_enabled, now(), p_admin)
  on conflict (name) do update
    set enabled = excluded.enabled, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
$$;

-- One row per UTC day, oldest first, counts only.
create function public.admin_usage(p_days integer) returns table (
  day date,
  new_people integer,
  active_people integer,
  messages integer,
  translated_messages integer,
  calls integer,
  answered_calls integer,
  call_minutes integer,
  translated_call_minutes integer
)
language sql stable security definer set search_path = '' as $$
  with days as (
    select d::date as day
    from generate_series(
      (now() at time zone 'utc')::date - (least(greatest(p_days, 1), 90) - 1),
      (now() at time zone 'utc')::date,
      interval '1 day'
    ) d
  )
  select
    days.day,
    (select count(*) from public.profiles p
      where (p.created_at at time zone 'utc')::date = days.day)::integer,
    (select count(*) from public.profiles p
      where (p.last_seen_at at time zone 'utc')::date = days.day)::integer,
    (select count(*) from public.messages m
      where (m.created_at at time zone 'utc')::date = days.day)::integer,
    (select count(*) from public.messages m
      where (m.created_at at time zone 'utc')::date = days.day and m.translation_status = 'done')::integer,
    (select count(*) from public.calls c
      where (c.created_at at time zone 'utc')::date = days.day)::integer,
    (select count(*) from public.calls c
      where (c.created_at at time zone 'utc')::date = days.day and c.answered_at is not null)::integer,
    (select coalesce(sum(c.seconds), 0) / 60 from public.calls c
      where (c.created_at at time zone 'utc')::date = days.day)::integer,
    (select coalesce(sum(c.seconds), 0) / 60 from public.calls c
      where (c.created_at at time zone 'utc')::date = days.day and c.translated)::integer
  from days
  order by days.day
$$;

revoke all on function private.refuse_audit_change() from public, anon, authenticated;
revoke all on function public.set_feature(text, boolean, uuid) from public, anon, authenticated;
revoke all on function public.admin_usage(integer) from public, anon, authenticated;
grant execute on function public.set_feature(text, boolean, uuid) to service_role;
grant execute on function public.admin_usage(integer) to service_role;
