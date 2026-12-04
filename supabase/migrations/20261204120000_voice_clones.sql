-- Your own voice (Design 14). One row per person: the latest clone attempt. The ready voice's
-- provider id is copied to profiles.voice_id, which the translator already uses.
-- Server only: RLS on, no policies, functions granted to service_role alone.
-- Lock order, everywhere: profiles, then voice_clones (no deadlocks between these functions).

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

-- Provider voices still to delete. A voice id leaves the database only through this queue, in
-- the same transaction, so a provider outage can't lose it; the scheduled sweep retries.
create table public.voice_deletions (
  voice_id text primary key,
  queued_at timestamptz not null default now()
);
alter table public.voice_deletions enable row level security;
revoke all on public.voice_deletions from anon, authenticated;

-- Starts (or restarts) an attempt. Refuses NO_PROFILE (unknown or deleted) and GUEST.
create function public.start_voice_clone(p_user uuid, p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_guest boolean;
begin
  select is_guest into v_guest from public.profiles
  where id = p_user and deleted_at is null
  for share;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_guest then raise exception 'GUEST'; end if;
  insert into public.voice_clones (user_id, attempt_id, status, consent_at, created_at, updated_at)
  values (p_user, p_attempt, 'processing', now(), now(), now())
  on conflict (user_id) do update set
    attempt_id = excluded.attempt_id, status = 'processing', consent_at = excluded.consent_at,
    created_at = excluded.created_at, updated_at = excluded.updated_at;
end $$;

-- Records an attempt's outcome: p_voice_id null = failed. Only the current, still-processing
-- attempt of a live account counts (else SUPERSEDED). A replaced voice is queued for deletion
-- and its id returned, so the caller can delete it at the provider right away.
create function public.finish_voice_clone(p_user uuid, p_attempt uuid, p_voice_id text)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  select voice_id into v_old from public.profiles
  where id = p_user and deleted_at is null
  for update;
  if not found then raise exception 'SUPERSEDED'; end if;
  perform 1 from public.voice_clones
  where user_id = p_user and attempt_id = p_attempt and status = 'processing'
  for update;
  if not found then raise exception 'SUPERSEDED'; end if;
  if p_voice_id is null then
    update public.voice_clones set status = 'failed', updated_at = now() where user_id = p_user;
    return null;
  end if;
  if v_old is not null and v_old <> p_voice_id then
    insert into public.voice_deletions (voice_id) values (v_old) on conflict do nothing;
  end if;
  update public.profiles set voice_id = p_voice_id where id = p_user;
  update public.voice_clones set status = 'ready', updated_at = now() where user_id = p_user;
  return nullif(v_old, p_voice_id);
end $$;

-- Forgets your voice: calls use the standard voice at once. The old id is queued for deletion
-- and returned, or null.
create function public.delete_voice_clone(p_user uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_old text;
begin
  select voice_id into v_old from public.profiles where id = p_user for update;
  update public.profiles set voice_id = null where id = p_user;
  delete from public.voice_clones where user_id = p_user;
  if v_old is not null then
    insert into public.voice_deletions (voice_id) values (v_old) on conflict do nothing;
  end if;
  return v_old;
end $$;

-- Queues a provider voice the database never recorded (an attempt superseded meanwhile, or one
-- that finished after its time ran out).
create function public.queue_voice_deletion(p_voice_id text) returns void
language sql security definer set search_path = '' as $$
  insert into public.voice_deletions (voice_id) values (p_voice_id) on conflict do nothing
$$;

-- Oldest first, for the sweep.
create function public.pending_voice_deletions(p_limit int) returns setof text
language sql stable security definer set search_path = '' as $$
  select voice_id from public.voice_deletions order by queued_at, voice_id limit p_limit
$$;

-- Deleted at the provider: done.
create function public.forget_voice_deletion(p_voice_id text) returns void
language sql security definer set search_path = '' as $$
  delete from public.voice_deletions where voice_id = p_voice_id
$$;

-- Deleting an account also drops its clone attempt and queues its voice for deletion
-- (same body as before otherwise).
create or replace function public.delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_voice text;
begin
  select voice_id into v_voice from public.profiles
  where id = p_user and deleted_at is null
  for update;
  if not found then return; end if;
  delete from public.voice_clones where user_id = p_user;
  if v_voice is not null then
    insert into public.voice_deletions (voice_id) values (v_voice) on conflict do nothing;
  end if;
  delete from public.messages where sender_id = p_user;
  delete from public.device_tokens where user_id = p_user;
  update public.profiles set
    display_name = 'Deleted account',
    username = 'x' || left(replace(gen_random_uuid()::text, '-', ''), 29),
    voice_id = null,
    last_seen_at = null,
    deleted_at = now()
  where id = p_user;
  delete from auth.users where id = p_user;
end $$;

revoke all on function public.start_voice_clone(uuid, uuid) from public, anon, authenticated;
revoke all on function public.finish_voice_clone(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.delete_voice_clone(uuid) from public, anon, authenticated;
revoke all on function public.queue_voice_deletion(text) from public, anon, authenticated;
revoke all on function public.pending_voice_deletions(int) from public, anon, authenticated;
revoke all on function public.forget_voice_deletion(text) from public, anon, authenticated;
revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.start_voice_clone(uuid, uuid) to service_role;
grant execute on function public.finish_voice_clone(uuid, uuid, text) to service_role;
grant execute on function public.delete_voice_clone(uuid) to service_role;
grant execute on function public.queue_voice_deletion(text) to service_role;
grant execute on function public.pending_voice_deletions(int) to service_role;
grant execute on function public.forget_voice_deletion(text) to service_role;
grant execute on function public.delete_account(uuid) to service_role;
