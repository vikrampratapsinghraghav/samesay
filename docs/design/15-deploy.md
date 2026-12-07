# Design 15: Deploying the backend (Vercel)

Status: **for review**. Group E, step 1: the backend goes live against `samesay-dev` for testing on two phones. Production (`samesay-prod`) is a later, separate step.

```
phone / web ──HTTPS──▶ Vercel  samesay-backend  (fra1, Frankfurt)
                        │  backend/index.ts ─▶ src/index.ts: wiring, `export default app`
                        │  waitUntil(missed-call push)   ← finishes after the reply
                        ├──▶ Supabase samesay-dev (eu-central-1, Frankfurt)
                        ├──▶ LiveKit Cloud (tokens, translator dispatch)
                        └──▶ Apple / Google push

Supabase pg_cron ── every minute ──▶ POST /api/calls/sweep  (x-sweep-secret)
```

## Where it runs

- Vercel project `samesay-backend` (created; Hono preset, root folder `backend/`). Region **fra1**, next to the database, so each database call stays in one city.
- Node **24** (our `engines`), not Vercel's default 26.
- Build: install the workspace with pnpm, build `@samesay/contracts` first (the backend imports its `dist/`), then Vercel bundles the backend.
- Deploys come from GitHub `main` once linked. Preview deploys (branches) keep Vercel's login wall; the production address does not, so the app can reach it.

## Code changes (small, tested, `pnpm verify` green)

1. **Entry point.** Vercel runs the Hono app that a file exports by default. `src/index.ts` stays the one wiring place: it builds the app and `export default app`. It only starts its own Node server when **not** on Vercel (`VERCEL` read through `config/env.ts`), so `pnpm dev` keeps working. A one-line `backend/index.ts` re-exports it, because Vercel looks at root files first and `src/app.ts` (the side-effect-free `createApp`) must not be picked.
2. **Work after the reply.** Ringing and translation already finish before the reply. The one exception, the missed-call push, is passed to an injected `background(job)` function: `waitUntil` from `@vercel/functions` on Vercel, a plain call locally. Tests pass a fake that awaits the job. The voice clone uses the same hook once a provider exists.
3. **The sweep timer.** Vercel's free plan only allows one scheduled job a day; the sweep must run every minute. So the database calls it: `pg_cron` + `pg_net` in a migration, with the secret kept in Supabase Vault, never in the migration file. If the backend is down the call just fails and the next minute tries again (nothing stuck, the sweep is safe to repeat).

## Settings and secrets

- I set via the Vercel connector: region, Node version, build command, login wall off for production only.
- Secrets (names only here; values entered by you in Vercel settings, or copied project-to-project from the old `voice-bridge` Vercel project if you say so; never pasted in chat): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `ANTHROPIC_API_KEY`, `APNS_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_TOPIC`, `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`, `SWEEP_SECRET`, `ALLOWED_ORIGINS`, `NODE_ENV=production`.
- Production refuses to start without its required settings (existing `env.ts` rule), so a missing key fails the deploy loudly instead of half-working.

## Order

1. This note approved.
2. Code changes 1–2 (+ tests), commit.
3. The 8 pending migrations on `samesay-dev`, then the sweep-timer migration.
4. Secrets in Vercel; link GitHub; deploy.
5. Check: `/api/health` 200, `/api/ready` 200, an unsigned request 401. Send the URL to the mobile session.
6. Add your row to `admins`.

## Not in this step

- `samesay-prod`, a custom domain, the translator on LiveKit Cloud agents (own step), a paid Vercel plan, an error tracker.
