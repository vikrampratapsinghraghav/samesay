-- Ringing: each phone install has a device id (the answering device must not get "stop"),
-- and nobody can ring the same person more than 5 times an hour.

alter table public.device_tokens
  add column device_id text not null check (device_id ~ '^[A-Za-z0-9._-]{1,64}$');
create unique index device_tokens_user_device on public.device_tokens (user_id, device_id);

create or replace function public.start_call(p_caller uuid, p_conversation uuid, p_type text, p_code text, p_ring_seconds integer)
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

  perform pg_advisory_xact_lock(hashtextextended(least(p_caller, v_callee)::text, 0));
  perform pg_advisory_xact_lock(hashtextextended(greatest(p_caller, v_callee)::text, 0));

  select * into v_call from public.calls
  where state in ('ringing', 'accepted')
    and ((caller_id = p_caller and callee_id = v_callee) or (caller_id = v_callee and callee_id = p_caller))
  limit 1;
  if found then return v_call; end if;

  -- Calls that actually rang this person in the last hour (busy ones didn't ring).
  if (select count(*) from public.calls
      where caller_id = p_caller and callee_id = v_callee and state <> 'busy'
        and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'RING_LIMIT';
  end if;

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

revoke all on function public.start_call(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.start_call(uuid, uuid, text, text, integer) to service_role;
