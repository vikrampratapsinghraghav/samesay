-- New chat searches people by name or username (3+ characters, at most 10 results). Names and
-- usernames only: phones are never matched or returned. Skips you, deleted and guest accounts,
-- people still on the placeholder username, and anyone blocked either way, so a block looks
-- exactly like nobody. The API validates the text and rate-limits callers.

create or replace function public.search_people(p_viewer uuid, p_query text, p_limit integer)
returns table (id uuid, display_name text, username text, lang text, last_seen_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with q as (
    -- LIKE wildcards in the text are matched literally.
    select lower(btrim(p_query)) as text,
           replace(replace(replace(lower(btrim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') as pattern
  )
  select p.id, p.display_name, p.username, p.lang, p.last_seen_at
  from public.profiles p, q
  where char_length(q.text) between 3 and 40
    and p.id <> p_viewer
    and p.deleted_at is null
    and not p.is_guest
    and p.username !~ '^u[0-9a-f]{12,}$'
    and (
      p.username like q.pattern || '%'
      or lower(p.display_name) like q.pattern || '%'
      or lower(p.display_name) like '% ' || q.pattern || '%'
    )
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = p_viewer and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = p_viewer)
    )
  order by (p.username = q.text) desc, (p.username like q.pattern || '%') desc, p.display_name, p.username
  limit greatest(0, least(coalesce(p_limit, 10), 10));
$$;

revoke all on function public.search_people(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.search_people(uuid, text, integer) to service_role;

-- The code now needs search_people(): /api/ready waits for this (REQUIRED_SCHEMA_VERSION).
-- 3 = everything through 20261210130000_search_people.sql.
create or replace function public.schema_version() returns integer
language sql immutable security definer set search_path = '' as $$
  select 3
$$;
