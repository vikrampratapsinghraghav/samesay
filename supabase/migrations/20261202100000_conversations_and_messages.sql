-- Chats (Design 09): one conversation per pair of people, translated messages, delivered and
-- read state, last seen. The server writes everything; apps read through RLS and Realtime.

-- ---------- one chat per pair ----------
-- "a:b" with the smaller id first; null is kept for group chats later.
alter table public.conversations add column pair_key text unique;

-- Opens the chat between two people, or returns the existing one. Both people are locked in a
-- fixed order, so two "start chat" taps at once can't create two chats.
create function public.open_conversation(p_user uuid, p_other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_key text := least(p_user, p_other)::text || ':' || greatest(p_user, p_other)::text;
  v_id uuid;
begin
  if p_user = p_other then raise exception 'SELF_CHAT'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(p_user, p_other)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_user, p_other)::text, 0));
  select id into v_id from public.conversations where pair_key = v_key;
  if found then return v_id; end if;
  insert into public.conversations (pair_key) values (v_key) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id) values (v_id, p_user), (v_id, p_other);
  return v_id;
end $$;

-- ---------- delivered, read, last seen ----------
alter table public.conversation_members
  add column last_delivered_at timestamptz,
  add column last_read_at timestamptz;
alter table public.profiles add column last_seen_at timestamptz;
grant select (last_seen_at) on public.profiles to authenticated;

-- ---------- messages ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  -- Chosen by the sending app, so a resend after a dropped connection never doubles a message.
  client_id uuid not null,
  body text not null check (char_length(body) between 1 and 2000),
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  translation text check (char_length(translation) <= 6000),
  translation_lang text check (translation_lang ~ '^[a-z]{2,3}$'),
  translation_status text not null check (translation_status in ('pending', 'done', 'failed', 'none')),
  created_at timestamptz not null default now(),
  unique (conversation_id, sender_id, client_id),
  check ((translation_status = 'done') = (translation is not null))
);
create index messages_timeline on public.messages (conversation_id, created_at desc, id desc);

alter table public.messages enable row level security;
create policy "members read the chat" on public.messages
  for select to authenticated using (private.is_member(conversation_id));
revoke insert, update, delete on public.messages from anon, authenticated;
revoke select on public.messages from anon;

-- Both phones see new messages, translations and read ticks live.
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversation_members;

-- ---------- chat list ----------
-- A person's chats, newest activity first: the other person, the latest message or call, and
-- how many messages from the other person they haven't read.
create function public.my_conversations(p_user uuid)
returns table (
  conversation_id uuid,
  other_id uuid,
  other_name text,
  other_username text,
  other_lang text,
  last_message_id uuid,
  last_sender_id uuid,
  last_body text,
  last_translation text,
  last_call_type text,
  last_call_state text,
  last_at timestamptz,
  unread integer
)
language sql stable security definer set search_path = '' as $$
  select
    me.conversation_id,
    other.id, other.display_name, other.username, other.lang,
    msg.id, msg.sender_id, msg.body, msg.translation,
    call.type, call.state,
    greatest(msg.created_at, call.created_at, conv.created_at),
    (select count(*) from public.messages m
      where m.conversation_id = me.conversation_id and m.sender_id <> p_user
        and m.created_at > coalesce(me.last_read_at, '-infinity'))::integer
  from public.conversation_members me
  join public.conversations conv on conv.id = me.conversation_id
  join public.conversation_members them
    on them.conversation_id = me.conversation_id and them.user_id <> p_user
  join public.profiles other on other.id = them.user_id
  left join lateral (
    select * from public.messages m where m.conversation_id = me.conversation_id
    order by m.created_at desc, m.id desc limit 1
  ) msg on true
  left join lateral (
    select * from public.calls c where c.conversation_id = me.conversation_id
    order by c.created_at desc limit 1
  ) call on true
  where me.user_id = p_user
  order by 12 desc
$$;

-- ---------- spending limits by amount ----------
-- take_rate_limit can now count more than one unit per request (e.g. characters translated).
drop function public.take_rate_limit(text, integer, integer);
create function public.take_rate_limit(p_key text, p_max integer, p_window_seconds integer, p_cost integer default 1)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, now(), p_cost)
  on conflict (key) do update set
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                        then now() else r.window_start end,
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                then p_cost else r.hits + p_cost end
  returning hits into v_hits;
  return p_max - v_hits;
end $$;

revoke all on function public.open_conversation(uuid, uuid) from public, anon, authenticated;
revoke all on function public.my_conversations(uuid) from public, anon, authenticated;
revoke all on function public.take_rate_limit(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.open_conversation(uuid, uuid) to service_role;
grant execute on function public.my_conversations(uuid) to service_role;
grant execute on function public.take_rate_limit(text, integer, integer, integer) to service_role;
