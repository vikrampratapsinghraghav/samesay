-- Message notifications. An iPhone has two push tokens per install: the VoIP token that rings
-- for calls ('voip') and the normal notification token for messages ('apns'). Android uses one
-- FCM token for both ('fcm'). So an install now keeps one token per kind, and the "5 most recent
-- phones" limit counts installs, not tokens.
alter table public.device_tokens drop constraint device_tokens_kind_check;
alter table public.device_tokens
  add constraint device_tokens_kind_check check (kind in ('voip', 'apns', 'fcm'));

drop index public.device_tokens_user_device;
create unique index device_tokens_user_device_kind on public.device_tokens (user_id, device_id, kind);

create or replace function public.register_device(
  p_user uuid, p_token text, p_device_id text, p_platform text, p_kind text, p_environment text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_owner public.device_tokens;
begin
  select * into v_owner from public.device_tokens where token = p_token for update;
  if found and v_owner.user_id <> p_user and v_owner.device_id <> p_device_id then
    raise exception 'TOKEN_TAKEN';
  end if;

  -- A new token of the same kind for the same install replaces its old one.
  delete from public.device_tokens
  where user_id = p_user and device_id = p_device_id and kind = p_kind and token <> p_token;

  insert into public.device_tokens (token, user_id, device_id, platform, kind, environment, updated_at)
  values (p_token, p_user, p_device_id, p_platform, p_kind, p_environment, now())
  on conflict (token) do update set
    user_id = excluded.user_id, device_id = excluded.device_id, platform = excluded.platform,
    kind = excluded.kind, environment = excluded.environment, updated_at = now();

  -- Each person keeps the tokens of their 5 most recently registered installs.
  delete from public.device_tokens
  where user_id = p_user and device_id not in (
    select device_id from public.device_tokens where user_id = p_user
    group by device_id order by max(updated_at) desc limit 5
  );
end $$;

revoke all on function public.register_device(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_device(uuid, text, text, text, text, text) to service_role;
