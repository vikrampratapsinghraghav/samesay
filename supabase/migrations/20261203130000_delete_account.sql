-- Deleting your account (Design 10, A4). The profile stays as a blank tombstone ("Deleted
-- account") so the other person's chats and call history still make sense; everything personal
-- goes: the messages you sent, your push tokens, your cloned voice id and the auth user (so the
-- phone number can sign up again as a new person).

alter table public.profiles add column deleted_at timestamptz;

-- Deleting the auth user must not cascade to the profile (it would take the other person's
-- chats and calls with it). delete_account() deletes the auth user itself.
alter table public.profiles drop constraint profiles_id_fkey;

create function public.delete_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = p_user and deleted_at is null for update;
  if not found then return; end if;
  delete from public.messages where sender_id = p_user;
  delete from public.device_tokens where user_id = p_user;
  update public.profiles set
    display_name = 'Deleted account',
    username = 'x' || left(replace(gen_random_uuid()::text, '-', ''), 29),
    voice_id = null,
    last_seen_at = null,
    deleted_at = now()
  where id = p_user;
  delete from auth.users where id = p_user;
end $$;

-- A deleted account has no "me" any more.
create or replace function public.my_profile(p_user uuid)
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
  where p.id = p_user and p.deleted_at is null
$$;

-- ...and can't take a username.
create or replace function public.set_username(p_user uuid, p_username text) returns void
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
    update public.profiles set username = p_username, username_changed_at = now() where id = p_user;
  exception when unique_violation then
    raise exception 'USERNAME_TAKEN';
  end;
end $$;

revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
