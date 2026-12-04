# Backend hardening backlog

From two independent reviews of `feat/call-core` (security and architecture, 1 Dec 2026). The work goes top to bottom; each item is ticked with its commit.

## Done

- [x] Translation budget: 120 min a day per account, 20 for guests (b8bfd99)
- [x] One interpreter per person in the translator, so extra devices don't multiply cost (b8bfd99)
- [x] CORS limited to listed origins (85173fd)
- [x] Call event logs: ids and states only (c407884)

## High

- [x] **Calls that never end.** A LiveKit webhook ends the call when its room empties, the sweep ends calls older than 4 hours, ending a call closes the LiveKit room, and tokens last 10 minutes
- [x] **One LiveKit identity per person.** A second device replaces the first instead of adding to it
- [x] **Timeouts everywhere.** Database 5 s, LiveKit 5 s, ringing capped at 4 s, Claude 8 s with one retry; the answer stops ringing before starting the translator
- [x] **Real SQL tests.** 16 pgTAP tests (`supabase/tests/calls_test.sql`): start_call (ring, merge, busy, stranger, stale ring, limit), profiles, budget, rate limit, RLS and grants. Passed on samesay-dev (rolled back); CI runs them on a fresh database
- [x] **Conversations API.** Start a chat, find someone by username, list chats and calls, send translated messages, ticks.
- [x] **Message push notifications.** iPhones register a second, notification token (`purpose: "messages"`); a new message notifies the reader in their language (APNs alert, FCM notification). 21 pgTAP tests pass on samesay-dev

## Medium

- [x] Rate limit per person on `/api/calls` and `/api/devices`: 120 a minute, 30 for guests, counted in the database
- [x] Busy calls count toward the ring limit (now passed in from the server); `start_call` ignores rang-out rows the sweep hasn't reached yet
- [x] Only "already changed" and "ended" errors are swallowed; outages are logged and the sweep keeps going
- [x] A losing answer gets the true reason (cancelled or ended), not always "answered elsewhere"
- [x] Logs carry the request id and user id automatically (AsyncLocalStorage); push failures log the call or message id and Apple's or Google's reason code
- [x] Phone registration as one atomic database function (`register_device()`, row lock, 4 more pgTAP tests)
- [x] Shared contract package `@samesay/contracts`: agent name, translator metadata, LiveKit identity, data topics, caption shape
- [x] One `publicCall` schema in `@samesay/contracts`, returned by the API and checked in tests (`answered_device` removed from the table)
- [x] Translator robustness: bad socket messages can't crash it; backoff (1–10 s) and a 3 s buffer on reconnect; Claude timeout; settings checked at startup; broken dispatch metadata logged as a warning
- [x] Tests for the translator's room wiring: a fake LiveKit room covers tracks per listener, captions, one pipeline per person, reconnects, ignored tracks, joining late, budget end
- [x] LiveKit tokens: apps can publish only microphone and camera, no data. Still to do in the app: accept translations and captions only from the translator

- [ ] A deleted account's access token stays valid until it expires (up to 1 hour; tokens are checked locally). Its profile is gone from `/api/me`, renames and username changes are refused, and group B's contact check refuses messages and calls; a phone registered in that hour is harmless but should also be refused — phones are now refused too (401, `register_device` NO_PROFILE); the token itself still lives up to an hour (Supabase setting)
- [x] Admins live in the `admins` table (`is_admin()` on every admin request): removing one takes effect at once, no redeploy
- [ ] No hosted error tracker yet (crashes are `error` log lines only); pick one (free tier or paid) when the owner decides
- [x] Signed-out requests to `/api/admin/*` get 404, like everyone who isn't an admin
- [x] Messages left `pending` by a crash mid-translation: the scheduled sweep fails them after 5 minutes
- [x] Voice review (A3): the 10 MB upload limit runs after sign-in and cheap checks (provider, guest, tries left); provider voices we drop go through a `voice_deletions` queue written in the same transaction and retried by the sweep; a timed-out clone is aborted and a late result deleted; account deletion queues the voice and drops the attempt, and a late clone can't land on the tombstone; voice functions lock `profiles` first; provider errors are logged by name only; sweep parts run independently; more pgTAP cases (failed attempt, deleted account, anon)
- [ ] The `admins` table starts empty: add the owner's row with SQL as part of the first deploy (Group E), or kill switches can't be flipped

## Low

- [x] One shared Postgrest helper for every store (f68d2fc); stores refuse with a code (`StoreRefusal`) and the feature writes the wording
- [x] `Ringer` interface in `domain/`; one shared `PushResult`; one device id schema; a `requireSecret` guard
- [x] Remove the unused `SESSION_SECRET` (sign-in uses Supabase tokens)
- [x] In-memory calls and chats helpers moved out of feature code into the tests that use them
- [x] Tests for untested branches: join retry, get race and outage, sweep skips settled calls, FCM sign-in failure, missing profile, 200 on merge
- [x] `glob` advisory via `@livekit/agents`: pinned to 14.0.6 for the transformer (only its unused CLI loads glob); `pnpm audit` is clean. Drop the override when `@livekit/agents` updates
