-- Calling base: people, who chats with whom, one row per call, and the phones to ring.
-- Row-level security is on for every table. Only the server (service role) changes calls,
-- conversations and device tokens; apps read what they're part of.

create schema if not exists private;

-- ---------- people ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  lang text not null default 'en' check (lang ~ '^[a-z]{2,3}$'),
  voice_id text check (char_length(voice_id) <= 64),
  created_at timestamptz not null default now()
);

-- Every new sign-in (phone or anonymous guest) gets a profile.
create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, username, lang)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Guest'), 40),
    'u' || left(replace(new.id::text, '-', ''), 12),
    case when new.raw_user_meta_data ->> 'lang' ~ '^[a-z]{2,3}$' then new.raw_user_meta_data ->> 'lang' else 'en' end
  );
  return new;
end $$;

create trigger create_profile after insert on auth.users
for each row execute function private.create_profile();

-- ---------- conversations ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user on public.conversation_members (user_id);

-- Membership checks used by the read rules. Security definer so a rule on
-- conversation_members can ask about conversation_members without looping.
create function private.is_member(p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation and user_id = auth.uid()
  )
$$;

create function private.shares_conversation(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.conversation_members mine
    join public.conversation_members theirs using (conversation_id)
    where mine.user_id = auth.uid() and theirs.user_id = p_other
  )
$$;

-- ---------- calls ----------
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^c-[a-z0-9]{12}$'),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  caller_id uuid not null references public.profiles (id) on delete cascade,
  callee_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('audio', 'video')),
  state text not null check (state in ('ringing', 'accepted', 'declined', 'busy', 'missed', 'cancelled', 'ended')),
  created_at timestamptz not null default now(),
  ring_expires_at timestamptz not null,
  answered_at timestamptz,
  answered_device text check (char_length(answered_device) <= 64),
  caller_joined_at timestamptz,
  callee_joined_at timestamptz,
  ended_at timestamptz,
  seconds integer check (seconds >= 0),
  check (caller_id <> callee_id),
  -- A finished call always says when it finished.
  check ((state in ('ringing', 'accepted')) = (ended_at is null))
);
create index calls_open_caller on public.calls (caller_id) where state in ('ringing', 'accepted');
create index calls_open_callee on public.calls (callee_id) where state in ('ringing', 'accepted');
create index calls_ringing_due on public.calls (ring_expires_at) where state = 'ringing';
create index calls_conversation on public.calls (conversation_id, created_at desc);

-- ---------- phones to ring ----------
create table public.device_tokens (
  token text primary key check (char_length(token) between 32 and 4096),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  kind text not null check (kind in ('voip', 'fcm')),
  environment text not null check (environment in ('sandbox', 'production')),
  updated_at timestamptz not null default now()
);
create index device_tokens_user on public.device_tokens (user_id);

-- ---------- read rules ----------
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.calls enable row level security;
alter table public.device_tokens enable row level security;

create policy "see yourself and people you chat with" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.shares_conversation(id));
create policy "edit your own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "members see the conversation" on public.conversations
  for select to authenticated using (private.is_member(id));
create policy "members see who is in it" on public.conversation_members
  for select to authenticated using (private.is_member(conversation_id));

create policy "caller and callee see the call" on public.calls
  for select to authenticated using (caller_id = (select auth.uid()) or callee_id = (select auth.uid()));
-- device_tokens: no policy, so apps can't read or write it at all.

-- Apps write nothing directly except their own name and language.
revoke insert, update, delete on all tables in schema public from anon, authenticated;
revoke select on all tables in schema public from anon;
grant update (display_name, lang) on public.profiles to authenticated;

-- Every device of both people sees call changes live.
alter publication supabase_realtime add table public.calls;

-- ---------- server-only functions ----------
-- Starts a call between the two members of a conversation, deciding in one transaction:
-- a call already ringing or live between these two is returned (both pressed Call at once);
-- either person busy with someone else gives a "busy" record; otherwise a new ringing call.
create function public.start_call(p_caller uuid, p_conversation uuid, p_type text, p_code text, p_ring_seconds integer)
returns public.calls
language plpgsql security definer set search_path = '' as $$
declare
  v_callee uuid;
  v_call public.calls;
begin
  if (select count(*) from public.conversation_members where conversation_id = p_conversation) <> 2
     or not exists (select 1 from public.conversation_members where conversation_id = p_conversation and user_id = p_caller) then
    raise exception 'NOT_A_MEMBER';
  end if;
  select user_id into v_callee from public.conversation_members
  where conversation_id = p_conversation and user_id <> p_caller;

  -- Same lock order for both people, so two calls between them can't deadlock.
  perform pg_advisory_xact_lock(hashtextextended(least(p_caller, v_callee)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_caller, v_callee)::text, 0));

  select * into v_call from public.calls
  where state in ('ringing', 'accepted')
    and ((caller_id = p_caller and callee_id = v_callee) or (caller_id = v_callee and callee_id = p_caller))
  limit 1;
  if found then return v_call; end if;

  if exists (
    select 1 from public.calls
    where state in ('ringing', 'accepted')
      and (caller_id in (p_caller, v_callee) or callee_id in (p_caller, v_callee))
  ) then
    insert into public.calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at, ended_at, seconds)
    values (p_code, p_conversation, p_caller, v_callee, p_type, 'busy', now(), now(), 0)
    returning * into v_call;
    return v_call;
  end if;

  insert into public.calls (code, conversation_id, caller_id, callee_id, type, state, ring_expires_at)
  values (p_code, p_conversation, p_caller, v_callee, p_type, 'ringing', now() + make_interval(secs => p_ring_seconds))
  returning * into v_call;
  return v_call;
end $$;

-- For /api/ready: true only when every table in public has row-level security on.
create function public.rls_on_all_tables() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity)
$$;

revoke all on function public.start_call(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.rls_on_all_tables() from public, anon, authenticated;
grant execute on function public.start_call(uuid, uuid, text, text, integer) to service_role;
grant execute on function public.rls_on_all_tables() to service_role;
revoke all on function private.create_profile() from public, anon, authenticated;
-- The read rules call these membership checks as the signed-in person.
grant usage on schema private to authenticated;
revoke all on function private.is_member(uuid), private.shares_conversation(uuid) from public, anon;
grant execute on function private.is_member(uuid), private.shares_conversation(uuid) to authenticated;
