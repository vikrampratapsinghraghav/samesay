-- 1. Request rate limits shared by every server instance: a fixed window per key, counted
--    atomically in one statement.
-- 2. start_call: busy calls count toward the hourly limit (they reach the callee's devices
--    too), the limit comes from the server, and a ringing call past its ring time that the
--    sweep hasn't reached yet no longer counts as "ringing" or "busy".

create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

create function public.take_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  insert into private.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                        then now() else r.window_start end,
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                then 1 else r.hits + 1 end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;
revoke all on function public.take_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_rate_limit(text, integer, integer) to service_role;

drop function public.start_call(uuid, uuid, text, text, integer);

create function public.start_call(
  p_caller uuid, p_conversation uuid, p_type text, p_code text,
  p_ring_seconds integer, p_ring_limit integer
) returns public.calls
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

  -- "Open" = accepted, or still ringing within its ring time.
  select * into v_call from public.calls
  where (state = 'accepted' or (state = 'ringing' and ring_expires_at > now()))
    and ((caller_id = p_caller and callee_id = v_callee) or (caller_id = v_callee and callee_id = p_caller))
  limit 1;
  if found then return v_call; end if;

  if (select count(*) from public.calls
      where caller_id = p_caller and callee_id = v_callee
        and created_at > now() - interval '1 hour') >= p_ring_limit then
    raise exception 'RING_LIMIT';
  end if;

  if exists (
    select 1 from public.calls
    where (state = 'accepted' or (state = 'ringing' and ring_expires_at > now()))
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

revoke all on function public.start_call(uuid, uuid, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.start_call(uuid, uuid, text, text, integer, integer) to service_role;

-- 3. Which device answered isn't needed after the moment of answering (ringing stops using the
--    device from the request), and apps could read it through Realtime: drop it.
alter table public.calls drop column answered_device;
