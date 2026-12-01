-- Usernames came from only 12 characters of the user id, so two sign-ins could collide and the
-- second sign-up would fail. Use 29 characters (116 random bits) instead, within the 30 allowed.
create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, username, lang)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Guest'), 40),
    'u' || left(replace(new.id::text, '-', ''), 29),
    case when new.raw_user_meta_data ->> 'lang' ~ '^[a-z]{2,3}$' then new.raw_user_meta_data ->> 'lang' else 'en' end
  );
  return new;
end $$;

revoke all on function private.create_profile() from public, anon, authenticated;
