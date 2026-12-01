-- Registering a phone in one transaction (it was four separate requests that two sign-ins at
-- once could interleave). The token row is locked while deciding:
--   * a token that belongs to another account moves only when the same install (device id)
--     asks, e.g. a new sign-in on that phone; otherwise 'TOKEN_TAKEN';
--   * a new token for the same install replaces its old one;
--   * each person keeps their 5 most recent phones.
create function public.register_device(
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

  delete from public.device_tokens
  where user_id = p_user and device_id = p_device_id and token <> p_token;

  insert into public.device_tokens (token, user_id, device_id, platform, kind, environment, updated_at)
  values (p_token, p_user, p_device_id, p_platform, p_kind, p_environment, now())
  on conflict (token) do update set
    user_id = excluded.user_id, device_id = excluded.device_id, platform = excluded.platform,
    kind = excluded.kind, environment = excluded.environment, updated_at = now();

  delete from public.device_tokens
  where token in (
    select token from public.device_tokens where user_id = p_user
    order by updated_at desc offset 5
  );
end $$;

revoke all on function public.register_device(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.register_device(uuid, text, text, text, text, text) to service_role;
