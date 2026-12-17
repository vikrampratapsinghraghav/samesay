-- The sweep timer (docs/design/15-deploy.md): every minute the database calls the backend's
-- POST /api/calls/sweep, which ends unanswered calls as missed, stops the callee's phones ringing
-- and sends the missed-call push. Vercel's free plan can't run a job every minute.
--
-- The address and the secret live in Supabase Vault, never in this file:
--   select vault.create_secret('https://<backend>/api/calls/sweep', 'sweep_url');
--   select vault.create_secret('<same value as SWEEP_SECRET in Vercel>', 'sweep_secret');
-- Until both exist the job does nothing. A missed minute is harmless: the sweep is safe to repeat.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.call_sweep()
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sweep_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sweep_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('content-type', 'application/json', 'x-sweep-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
end $$;

-- Only the scheduler runs it.
revoke all on function public.call_sweep() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'call-sweep';
select cron.schedule('call-sweep', '* * * * *', 'select public.call_sweep()');
