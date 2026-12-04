-- Admins (Design 13) live in a table, so adding or removing one needs no redeploy. Only the
-- database owner adds rows (SQL editor or a migration); there is no endpoint that grants admin.
create table public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function public.is_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    join public.profiles p on p.id = a.user_id
    where a.user_id = p_user and p.deleted_at is null and not p.is_guest
  )
$$;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(uuid) to service_role;
