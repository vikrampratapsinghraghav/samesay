-- Your account (Design 10): read your own profile with phone number and flags, change your
-- username at most once every 30 days, and see what's left of a limit without spending it.

alter table public.profiles add column username_changed_at timestamptz;

-- Your own profile, for Settings: never shown to anyone else. Phone numbers come from Supabase
-- Auth without the "+"; the API returns E.164.
create function public.my_profile(p_user uuid)
returns table (
  id uuid,
  display_name text,
  username text,
  lang text,
  is_guest boolean,
  has_voice boolean,
  phone text,
  username_changed_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.display_name, p.username, p.lang, p.is_guest, p.voice_id is not null,
    case when coalesce(u.phone, '') = '' then null else '+' || ltrim(u.phone, '+') end,
    p.username_changed_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where p.id = p_user
$$;

-- Changes a username. The row lock makes two changes at once take turns, so the 30-day rule
-- can't be beaten by sending two requests together. Placeholder-looking names ("u" + hex) are
-- kept for new accounts.
create function public.set_username(p_user uuid, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles;
begin
  if p_username !~ '^[a-z0-9_]{3,30}$' or p_username ~ '^u[0-9a-f]{12,}$' then
    raise exception 'USERNAME_INVALID';
  end if;
  select * into v_profile from public.profiles where id = p_user for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_profile.username = p_username then return; end if;
  if v_profile.username_changed_at > now() - interval '30 days' then
    raise exception 'TOO_SOON';
  end if;
  begin
    update public.profiles set username = p_username, username_changed_at = now() where id = p_user;
  exception when unique_violation then
    raise exception 'USERNAME_TAKEN';
  end;
end $$;

-- How much of a limit is left, without counting anything.
create function public.peek_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select p_max - r.hits from private.rate_limits r
    where r.key = p_key and r.window_start >= now() - make_interval(secs => p_window_seconds)
  ), p_max)
$$;

revoke all on function public.my_profile(uuid) from public, anon, authenticated;
revoke all on function public.set_username(uuid, text) from public, anon, authenticated;
revoke all on function public.peek_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.my_profile(uuid) to service_role;
grant execute on function public.set_username(uuid, text) to service_role;
grant execute on function public.peek_rate_limit(text, integer, integer) to service_role;
