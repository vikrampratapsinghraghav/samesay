# Design 01: Who is calling, and where calls are stored

Status: **for review**. Nothing here is built yet, except the call state machine (`backend/src/domain/call-state.ts`, c3357b5).

This step gives the backend two things every call needs: it knows **who** sent a request, and it **stores** calls in the new `samesay-dev` Supabase project (ref `thzeawyhgledzjwoxqgy`, Frankfurt, free plan).

## 1. Who is calling (sign-in check)

**How it works**
- People sign in with Supabase Auth (phone, or guest). Supabase gives the app a short-lived **access token** (a signed JWT).
- The web app and the native apps send it on every request: `Authorization: Bearer <token>`. There are no cookies in the new backend, so web, iPhone and Android all work the same way.
- The backend checks the token **itself**, with no network call per request. It uses Supabase's public signing keys from `<SUPABASE_URL>/auth/v1/.well-known/jwks.json`, cached and refreshed when a new key appears.

**What is checked** (any failure means no entry)
| Check | Rule |
|---|---|
| Signature | Supabase's asymmetric keys only (ES256 or RS256). The old shared-secret HS256 tokens are refused |
| Issuer | exactly `<SUPABASE_URL>/auth/v1` |
| Audience | `authenticated` |
| Expiry | not expired (30 s clock allowance) |
| Subject | a user id (UUID) |

**Result:** `{ userId, kind }`, where `kind` is `guest` when the token says `is_anonymous: true`, and `user` otherwise.

**When it can't tell** (fail-closed, as the architecture already requires)
- A bad, expired or forged token → `401 Sign in required`.
- The keys can't be fetched, or a check times out → `503`. It never lets a request through.

**Guests:** Supabase's own anonymous sign-in replaces the old made-up guest emails. Limits on guests (5 new per network per hour, smaller usage budgets) stay enforced on the server.

**Code**
- `src/services/supabase-jwt-verifier.ts`: `createSupabaseJwtVerifier({ supabaseUrl, fetchTimeoutMs })` → `AuthVerifier` (the interface already in `src/domain/guards.ts`).
- Library: `jose` 6.2.19 (standard JWT/JWKS checks).
- Tests: tokens signed with keys generated in the test, served from a fake key endpoint. Cases: valid user, valid guest, expired, wrong issuer, wrong audience, HS256 token, unknown key, key endpoint down (→ rejects, so 503), timeout.
- `src/index.ts` swaps `denyAllVerifier` for the real one when `SUPABASE_URL` is set.

## 2. Where calls are stored (database)

Every table is created by a migration file in `samesay/supabase/migrations/`, so the whole database can be rebuilt from git. No edits in the dashboard.

**Tables for this step** (only what calls need; chat messages come with the chat phase)

| Table | Holds | Who can read (row-level security) | Who can write |
|---|---|---|---|
| `profiles` | id (= auth user), display name, username, language, voice id | everyone signed in sees name/language of people they share a conversation with; you see your own row fully | you update your own name/language; the server everything else |
| `conversations` | id, created_at | members | server only |
| `conversation_members` | conversation, user | members of that conversation | server only |
| `calls` | id, code, conversation, caller, callee, type, state, ring_expires_at, answered_at, answered_device, caller/callee_joined_at, ended_at, seconds | the caller and the callee | **server only** |
| `device_tokens` | user, platform (`ios`/`android`), kind (`voip`/`fcm`), token, environment | nobody (server only) | server only |

- Row-level security is on for every table. The readiness check (`/api/ready`) already refuses to say "ready" if any table lacks it.
- `calls` is published to Supabase Realtime, so every device of both people sees state changes within a second ("answered", "missed", ...). Realtime respects the read rules above.

**Two people starting calls at the same moment.** A database function `start_call(caller, conversation, type)` takes a lock on both user ids, sorted so two calls can't deadlock. It then decides in one transaction:
- If either person is already in a call with someone else → a `busy` record.
- If a call between these two is already ringing → that same call, so both land in one call.
- Otherwise → a new `ringing` call.

**First answer wins.** Every state change is `update calls set … where id = $1 and state = $from`. If another device changed it first, zero rows come back and that device gets `409 Already answered`.

**Code**
- `src/domain/call-repository.ts` (interface): `start(callerId, conversationId, type)`, `find(id)`, `updateIfState(id, from, patch)`, `overdue(now)`.
- `src/data/supabase-call-repository.ts`: the implementation, using `@supabase/supabase-js` 2.120.0 with the server-only secret key (never sent to apps).
- `src/data/supabase-database-health.ts`: `ping` + the RLS check, which turns `/api/ready` green.
- Tests: the repository against `samesay-dev` with throwaway test users created and deleted by the test. Local Supabase in Docker comes later for CI.

## Settings (in `backend/.env.example`, already there)
`SUPABASE_URL`, `SUPABASE_SECRET_KEY`. Values go only in your local `.env` and on Vercel. Never in git, never in chat.

## Decisions for you
1. **Guests use Supabase anonymous sign-in** instead of made-up emails. Recommended: it's built in, and the token marks guests clearly.
2. **Tokens in the `Authorization` header, no cookies.** Recommended: one way for web and native apps.

## After this step
Design 02: the call API (start, answer, decline, cancel, end, join), LiveKit tokens only after a call is accepted, and Apple push "ring" / "stop ringing".
