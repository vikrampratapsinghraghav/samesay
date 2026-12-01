-- Translation costs money (speech to text, Claude, voices), so each person gets a daily budget
-- of translated call time. Calls remember whether the translator was in them, and profiles
-- remember whether the person is a guest (anonymous sign-in, smaller budget).

alter table public.calls add column translated boolean not null default false;
alter table public.profiles add column is_guest boolean not null default false;

create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, username, lang, is_guest)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Guest'), 40),
    'u' || left(replace(new.id::text, '-', ''), 29),
    case when new.raw_user_meta_data ->> 'lang' ~ '^[a-z]{2,3}$' then new.raw_user_meta_data ->> 'lang' else 'en' end,
    coalesce(new.is_anonymous, false)
  );
  return new;
end $$;
revoke all on function private.create_profile() from public, anon, authenticated;

-- Seconds of translated calls this person had since midnight UTC: finished calls count their
-- length, a call still going counts from when it was answered.
create function public.translated_seconds_today(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(
    case when state = 'accepted' then extract(epoch from now() - answered_at)
         else coalesce(seconds, 0) end
  ), 0)::integer
  from public.calls
  where translated
    and (caller_id = p_user or callee_id = p_user)
    and answered_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'
$$;
revoke all on function public.translated_seconds_today(uuid) from public, anon, authenticated;
grant execute on function public.translated_seconds_today(uuid) to service_role;
