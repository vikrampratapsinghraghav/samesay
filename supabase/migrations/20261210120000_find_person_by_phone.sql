-- New chat finds someone by their full phone number. Phones live in auth.users, which only the
-- server may read: this returns the profile id for one exact, confirmed number (digits, no "+"),
-- never the other way round, and skips deleted and guest accounts. The API rate-limits callers
-- (guests can't look up at all) and never echoes phones.

create or replace function public.find_profile_by_phone(p_phone text)
returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.phone = p_phone
    and u.phone_confirmed_at is not null
    and p.deleted_at is null
    and not p.is_guest
  limit 1;
$$;

revoke all on function public.find_profile_by_phone(text) from public, anon, authenticated;
grant execute on function public.find_profile_by_phone(text) to service_role;

-- Choosing a username for the first time (moving off the "u" + hex placeholder at sign-up) doesn't
-- start the 30-day wait, so a typo made during sign-up can still be fixed. Otherwise unchanged
-- from the current set_username().
create or replace function public.set_username(p_user uuid, p_username text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles;
begin
  if p_username !~ '^[a-z0-9_]{3,30}$' or p_username ~ '^u[0-9a-f]{12,}$' then
    raise exception 'USERNAME_INVALID';
  end if;
  select * into v_profile from public.profiles where id = p_user and deleted_at is null for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_profile.username = p_username then return; end if;
  if v_profile.username_changed_at > now() - interval '30 days' then
    raise exception 'TOO_SOON';
  end if;
  begin
    update public.profiles
    set username = p_username,
        username_changed_at = case
          when v_profile.username ~ '^u[0-9a-f]{12,}$' then v_profile.username_changed_at
          else now()
        end
    where id = p_user;
  exception when unique_violation then
    raise exception 'USERNAME_TAKEN';
  end;
end $$;

-- The code now needs find_profile_by_phone(): /api/ready waits for this (REQUIRED_SCHEMA_VERSION).
-- 2 = everything through 20261210120000_find_person_by_phone.sql.
create or replace function public.schema_version() returns integer
language sql immutable security definer set search_path = '' as $$
  select 2
$$;
