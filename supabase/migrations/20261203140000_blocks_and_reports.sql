-- Safety (Design 11): blocking someone stops all contact both ways (messages, calls, new chats),
-- and reports are kept for review. The rule lives in triggers, so no write path can skip it.
-- Needs profiles.deleted_at (20261203130000_delete_account.sql): deleted accounts can't be contacted.

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid references public.messages (id) on delete set null,
  reason text not null check (reason in ('spam', 'abuse', 'impersonation', 'other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
create index reports_reported on public.reports (reported_id, created_at desc);

-- Server only: no policies, so apps can't read or write either table.
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
revoke all on public.blocks, public.reports from anon, authenticated;

-- May these two people reach each other? No when either blocked the other or either account
-- is deleted.
create function private.can_contact(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
      select 1 from public.blocks
      where (blocker_id = p_a and blocked_id = p_b) or (blocker_id = p_b and blocked_id = p_a)
    )
    and not exists (
      select 1 from public.profiles where id in (p_a, p_b) and deleted_at is not null
    )
$$;

create function private.refuse_blocked_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.sender_id
      and not private.can_contact(new.sender_id, user_id)
  ) then
    raise exception 'BLOCKED';
  end if;
  return new;
end $$;
create trigger refuse_blocked before insert on public.messages
for each row execute function private.refuse_blocked_message();

create function private.refuse_blocked_call() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_contact(new.caller_id, new.callee_id) then raise exception 'BLOCKED'; end if;
  return new;
end $$;
create trigger refuse_blocked before insert on public.calls
for each row execute function private.refuse_blocked_call();

-- After the statement's rows are in, so a new chat's two members see each other.
create function private.refuse_blocked_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.conversation_members
    where conversation_id = new.conversation_id and user_id <> new.user_id
      and not private.can_contact(new.user_id, user_id)
  ) then
    raise exception 'BLOCKED';
  end if;
  return null;
end $$;
create trigger refuse_blocked after insert on public.conversation_members
for each row execute function private.refuse_blocked_member();

create function public.block_user(p_user uuid, p_other uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user = p_other then raise exception 'SELF_BLOCK'; end if;
  if not exists (select 1 from public.profiles where id = p_other and deleted_at is null) then
    raise exception 'NO_PROFILE';
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (p_user, p_other)
  on conflict do nothing;
end $$;

create function public.file_report(
  p_reporter uuid, p_reported uuid, p_message uuid, p_reason text, p_note text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if p_reporter = p_reported then raise exception 'SELF_REPORT'; end if;
  if not exists (select 1 from public.profiles where id = p_reported) then
    raise exception 'NO_PROFILE';
  end if;
  if p_message is not null and not exists (
    select 1 from public.messages m
    join public.conversation_members cm on cm.conversation_id = m.conversation_id
    where m.id = p_message and m.sender_id = p_reported and cm.user_id = p_reporter
  ) then
    raise exception 'NO_MESSAGE';
  end if;
  insert into public.reports (reporter_id, reported_id, message_id, reason, note)
  values (p_reporter, p_reported, p_message, p_reason, nullif(trim(p_note), ''))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function private.can_contact(uuid, uuid) from public, anon, authenticated;
revoke all on function private.refuse_blocked_message() from public, anon, authenticated;
revoke all on function private.refuse_blocked_call() from public, anon, authenticated;
revoke all on function private.refuse_blocked_member() from public, anon, authenticated;
revoke all on function public.block_user(uuid, uuid) from public, anon, authenticated;
revoke all on function public.file_report(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.block_user(uuid, uuid) to service_role;
grant execute on function public.file_report(uuid, uuid, uuid, text, text) to service_role;
