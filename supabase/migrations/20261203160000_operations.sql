-- Operations (Design 13): kill switches, the admin audit log and the usage view.
-- Server only: RLS on, no policies, functions granted to service_role alone.
-- Needs 20261203150000_last_seen.sql (touch_last_seen is redefined here to record daily activity).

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
create trigger append_only_truncate before truncate on public.admin_audit
for each statement execute function private.refuse_audit_change();
revoke truncate on public.admin_audit from service_role;

-- Who used the app on which UTC day, for the usage view (last_seen_at only keeps the latest visit).
create table public.profile_activity (
  day date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (day, user_id)
);
alter table public.profile_activity enable row level security;
revoke all on public.profile_activity from anon, authenticated;

create or replace function public.touch_last_seen(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set last_seen_at = now()
  where id = p_user and deleted_at is null
    and (last_seen_at is null or last_seen_at < now() - interval '1 minute');
  if found then
    insert into public.profile_activity (day, user_id)
    values ((now() at time zone 'utc')::date, p_user)
    on conflict do nothing;
  end if;
end $$;

create function public.set_feature(p_name text, p_enabled boolean, p_admin uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.feature_switches (name, enabled, updated_at, updated_by)
  values (p_name, p_enabled, now(), p_admin)
  on conflict (name) do update
    set enabled = excluded.enabled, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
$$;

-- The usage view reads recent rows by time.
create index messages_created on public.messages (created_at);
create index calls_created on public.calls (created_at);
create index profiles_created on public.profiles (created_at);

-- One row per UTC day, oldest first, counts only. Each table is scanned once over a timestamp
-- range (index-friendly), then grouped by UTC day.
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
  with bounds as (
    select (now() at time zone 'utc')::date - (least(greatest(p_days, 1), 90) - 1) as first_day
  ),
  since as (select (first_day::timestamp at time zone 'utc') as ts, first_day from bounds),
  days as (
    select d::date as day
    from since, generate_series(since.first_day, (now() at time zone 'utc')::date, interval '1 day') d
  ),
  p as (
    select (created_at at time zone 'utc')::date as day, count(*) as n
    from public.profiles, since where created_at >= since.ts group by 1
  ),
  a as (
    select pa.day, count(*) as n
    from public.profile_activity pa, since where pa.day >= since.first_day group by 1
  ),
  m as (
    select (created_at at time zone 'utc')::date as day, count(*) as n,
      count(*) filter (where translation_status = 'done') as translated
    from public.messages, since where created_at >= since.ts group by 1
  ),
  c as (
    select (created_at at time zone 'utc')::date as day, count(*) as n,
      count(*) filter (where answered_at is not null) as answered,
      coalesce(sum(seconds), 0) / 60 as minutes,
      coalesce(sum(seconds) filter (where translated), 0) / 60 as translated_minutes
    from public.calls, since where created_at >= since.ts group by 1
  )
  select days.day,
    coalesce(p.n, 0)::integer, coalesce(a.n, 0)::integer,
    coalesce(m.n, 0)::integer, coalesce(m.translated, 0)::integer,
    coalesce(c.n, 0)::integer, coalesce(c.answered, 0)::integer,
    coalesce(c.minutes, 0)::integer, coalesce(c.translated_minutes, 0)::integer
  from days
  left join p on p.day = days.day
  left join a on a.day = days.day
  left join m on m.day = days.day
  left join c on c.day = days.day
  order by days.day
$$;

revoke all on function private.refuse_audit_change() from public, anon, authenticated;
revoke all on function public.set_feature(text, boolean, uuid) from public, anon, authenticated;
revoke all on function public.admin_usage(integer) from public, anon, authenticated;
grant execute on function public.set_feature(text, boolean, uuid) to service_role;
grant execute on function public.admin_usage(integer) to service_role;
