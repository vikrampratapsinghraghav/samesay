-- Your own voice (Design 14). One row per person: the latest clone attempt. The ready voice's
-- provider id is copied to profiles.voice_id, which the translator already uses.
-- Server only: RLS on, no policies, functions granted to service_role alone.

create table public.voice_clones (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  attempt_id uuid not null,
  status text not null check (status in ('processing', 'ready', 'failed')),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.voice_clones enable row level security;
revoke all on public.voice_clones from anon, authenticated;

-- Starts (or restarts) an attempt. Refuses NO_PROFILE (unknown or deleted) and GUEST.
create function public.start_voice_clone(p_user uuid, p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_guest boolean;
begin
  select is_guest into v_guest from public.profiles where id = p_user and deleted_at is null;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_guest then raise exception 'GUEST'; end if;
  insert into public.voice_clones (user_id, attempt_id, status, consent_at, created_at, updated_at)
  values (p_user, p_attempt, 'processing', now(), now(), now())
  on conflict (user_id) do update set
    attempt_id = excluded.attempt_id, status = 'processing', consent_at = excluded.consent_at,
    created_at = excluded.created_at, updated_at = excluded.updated_at;
end $$;

-- Records an attempt's outcome: p_voice_id null = failed. Only the current, still-processing
-- attempt counts (else SUPERSEDED). Returns the replaced voice id to delete at the provider.
create function public.finish_voice_clone(p_user uuid, p_attempt uuid, p_voice_id text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  perform 1 from public.voice_clones
  where user_id = p_user and attempt_id = p_attempt and status = 'processing'
  for update;
  if not found then raise exception 'SUPERSEDED'; end if;
  if p_voice_id is null then
    update public.voice_clones set status = 'failed', updated_at = now() where user_id = p_user;
    return null;
  end if;
  select voice_id into v_old from public.profiles where id = p_user for update;
  update public.profiles set voice_id = p_voice_id where id = p_user;
  update public.voice_clones set status = 'ready', updated_at = now() where user_id = p_user;
  return nullif(v_old, p_voice_id);
end $$;

-- Forgets your voice: calls use the standard voice at once. Returns the id to delete at the
-- provider, or null.
create function public.delete_voice_clone(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  select voice_id into v_old from public.profiles where id = p_user for update;
  update public.profiles set voice_id = null where id = p_user;
  delete from public.voice_clones where user_id = p_user;
  return v_old;
end $$;

revoke all on function public.start_voice_clone(uuid, uuid) from public, anon, authenticated;
revoke all on function public.finish_voice_clone(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.delete_voice_clone(uuid) from public, anon, authenticated;
grant execute on function public.start_voice_clone(uuid, uuid) to service_role;
grant execute on function public.finish_voice_clone(uuid, uuid, text) to service_role;
grant execute on function public.delete_voice_clone(uuid) to service_role;
