-- A message whose translation was cut short (server crash, deploy) must not stay `pending`
-- forever: the scheduled sweep moves it to `failed` so the sender can retry.
-- `pending_since` is when it last became pending (sent, or retried), set by the database.

alter table public.messages add column pending_since timestamptz;
update public.messages set pending_since = created_at where translation_status = 'pending';
create index messages_pending on public.messages (pending_since) where translation_status = 'pending';

create function private.stamp_pending() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.translation_status = 'pending'
     and (tg_op = 'INSERT' or old.translation_status is distinct from 'pending') then
    new.pending_since := now();
  elsif new.translation_status <> 'pending' then
    new.pending_since := null;
  end if;
  return new;
end $$;
create trigger stamp_pending before insert or update of translation_status on public.messages
for each row execute function private.stamp_pending();

-- Pending since before p_before → failed. Returns how many.
create function public.fail_stale_translations(p_before timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  update public.messages set translation_status = 'failed'
  where translation_status = 'pending' and pending_since < p_before;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function private.stamp_pending() from public, anon, authenticated;
revoke all on function public.fail_stale_translations(timestamptz) from public, anon, authenticated;
grant execute on function public.fail_stale_translations(timestamptz) to service_role;
