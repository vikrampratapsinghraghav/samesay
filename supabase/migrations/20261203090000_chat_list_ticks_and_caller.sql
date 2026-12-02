-- The chat list also says who placed the last call (incoming or outgoing) and how far the other
-- person has received and read, so ticks are right the moment a chat opens.
drop function public.my_conversations(uuid);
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
  last_call_caller_id uuid,
  last_at timestamptz,
  unread integer,
  other_delivered_at timestamptz,
  other_read_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select
    me.conversation_id,
    other.id, other.display_name, other.username, other.lang,
    msg.id, msg.sender_id, msg.body, msg.translation,
    call.type, call.state, call.caller_id,
    greatest(msg.created_at, call.created_at, conv.created_at),
    (select count(*) from public.messages m
      where m.conversation_id = me.conversation_id and m.sender_id <> p_user
        and m.created_at > coalesce(me.last_read_at, '-infinity'))::integer,
    them.last_delivered_at, them.last_read_at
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
  order by 13 desc
$$;

revoke all on function public.my_conversations(uuid) from public, anon, authenticated;
grant execute on function public.my_conversations(uuid) to service_role;

-- Call history across all of a person's chats, newest first (the Calls tab).
create index if not exists calls_caller_created on public.calls (caller_id, created_at desc);
create index if not exists calls_callee_created on public.calls (callee_id, created_at desc);
