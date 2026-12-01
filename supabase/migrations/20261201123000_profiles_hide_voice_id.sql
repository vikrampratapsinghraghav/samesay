-- People you chat with may see your name, username and language, never your cloned voice id.
-- Row rules can't hide columns, so read access is granted per column; the server (service role)
-- still reads the whole row, which is how your own voice id reaches you.
revoke select on public.profiles from authenticated;
grant select (id, display_name, username, lang, created_at) on public.profiles to authenticated;
