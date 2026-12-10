# Backend architecture

Hono + TypeScript API for Samesay. `src/app.ts` composes the app from injected dependencies (no side effects); `src/index.ts` is the only place that reads the environment, builds real dependencies and starts the server (or, on Vercel, exports the app for the host to call; the small root `index.ts` points Vercel at it, since Vercel only takes an entry that imports `hono`). See `docs/design/15-deploy.md`.

## Layers

Imports only go downward. The layer map lives in `architecture.js` (single source of truth); ESLint and `check:architecture` read it and fail the build on any violation. Change a rule there and here in the same commit.

Every source file lives in one of these folders. Only `app.ts`, `app.test.ts` and `index.ts` sit directly in `src/`.

| Folder        | Owns                                                                        | May import                                        |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| `routes/`     | HTTP: parse input with zod, call a feature, shape the response              | features, domain, middleware (types), errors, lib |
| `middleware/` | Cross-request concerns: request id, logging, errors, auth/quota guards      | domain, errors, lib                               |
| `features/`   | Use cases; combine domain rules with data/services through their interfaces | domain, data, services, errors, lib               |
| `domain/`     | Types, zod schemas and interfaces (contracts). No I/O                       | lib                                               |
| `data/`       | Database access (Supabase in Phase 2) behind interfaces                     | errors, lib, config                               |
| `services/`   | External APIs (Claude, ElevenLabs, LiveKit, Twilio, APNs) behind interfaces | errors, lib, config                               |
| `errors/`     | `AppError` hierarchy and the client error envelope                          | lib                                               |
| `lib/`        | Generic helpers: logger, timeout                                            | nothing app-specific                              |
| `config/`     | Typed env (`loadEnv`), validated at startup                                 | lib                                               |

Explicitly forbidden (lint error): `routes` → `data`/`services`/`config`; `middleware` → `routes`/`features`/`data`/`services`/`config`; `features` → `routes`/`middleware`/`config`/another feature; `domain` → anything app-level; `data` ↔ `services`; `data`/`services` → `domain`; anything → `app`.

## Features

- One folder per feature: `src/features/<feature-name>/`, exactly one level deep.
- Every non-test file in a feature has a colocated `<file>.test.ts` (`check:architecture` fails otherwise).
- A feature never imports another feature.
- Scaffold with `pnpm --filter @samesay/backend new:feature <feature-name>`: it creates `<name>.ts` (use case with injected deps) and `<name>.test.ts` from `templates/feature/`, and passes `verify` as generated.

## Shared code

If code is reused by 2+ features, extract it to the shared layer **in the same PR**:

| What is shared                        | Goes to     |
| ------------------------------------- | ----------- |
| Types, zod schemas, interfaces, rules | `domain/`   |
| Generic helpers with no app knowledge | `lib/`      |
| Database access                       | `data/`     |
| External API calls                    | `services/` |

The cross-feature import ban makes the extraction mandatory.

## Naming

| Thing                | Rule                                                 | Enforced by                              |
| -------------------- | ---------------------------------------------------- | ---------------------------------------- |
| Files and folders    | kebab-case; `.ts`, tests `<name>.test.ts`            | `samesay/file-placement`, check          |
| Tests                | colocated next to the code they test                 | check (features), review                 |
| Types, interfaces    | PascalCase                                           | `naming-convention`                      |
| Functions, variables | camelCase; module constants may be UPPER_CASE        | `naming-convention`                      |
| zod schemas          | camelCase `<thing>Schema`, type `Thing = z.infer<…>` | `naming-convention` (camelCase) + review |
| Factories            | `create<Thing>(deps)` returns the configured fn      | review                                   |

## Enforcement

| Gate                           | Runs                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `pnpm verify`                  | `check:architecture` → lint (0 warnings) → format → typecheck → tests → knip       |
| pre-commit and pre-push hooks  | `pnpm verify` (lefthook)                                                           |
| CI on every PR and `main` push | `verify`, `pnpm audit --prod` (`ci.yml`); PR checklist ticked (`pr-checklist.yml`) |

No bypasses: inline `eslint-disable` is turned off (`noInlineConfig`), every `@ts-*` suppression comment is banned, and `check:architecture` rejects all of them in `src/`. A real exception goes in the PR under "Policy exceptions" with the reason, and the rule is changed in `architecture.js` and this file.

## Request pipeline

Fixed order in `createApp`:

1. `requestId`: reuses a well-formed `x-request-id`, otherwise generates one.
2. Log context: every log line written during the request carries its `requestId` (and `userId` once `requireAuth` passes), through `lib/log-context.ts`.
3. `requestLogger`: one JSON line per request (path only, never the query string), logged after the error handler so it records the final status.
4. `secureHeaders`: on every response, including 404 and 500. CSP `default-src 'none'`.
5. `cors`: preflights answered; only `ALLOWED_ORIGINS` (web app, `capacitor://localhost`, `https://localhost`) get CORS headers. Empty list: no browser on another site can call the API.
6. `bodyLimit`: `BODY_LIMIT_BYTES`, 413 before any route reads the body.
7. Routes. Then `notFound` → 404 envelope, `onError` → envelope; unknown errors become a generic 500 and are logged with their cause.

## Error contract

Every error response is `{ "error": { "code", "message", "requestId", "details?" } }` (`errors/envelope.ts`). `message` is always safe to show; internal messages stay in logs.

Stores never write words for people. An outage or odd data is `ServiceUnavailableError` (503, via `data/postgrest.ts`); a database rule saying no is a `StoreRefusal` with a code (`NOT_A_MEMBER`, `RING_LIMIT`, `TOKEN_TAKEN`), and the feature turns it into a 403, 409 or 429 with its own message. An unmapped refusal is a 500, so a new code can't slip through silently.

## Fail-closed rules

- `requireAuth(verifier)`: only a schema-valid principal passes. Missing/bad token or rejected token → 401; verifier error, timeout or malformed answer → 503.
- `requireQuota(store)`: needs a principal (401 otherwise). Used-up budget → 429; store error, timeout or ambiguous answer → 503.
- `requireSecret(header, secret)`: server-to-server only (the scheduler). Compared in constant time; missing or wrong → 401; no secret configured → 503.
- Defaults `denyAllVerifier` and `unavailableQuotaStore` deny everything until real ones are wired.
- `/api/ready`: 200 only when at least one probe exists and every probe returns exactly `ok: true`. The database probe also requires RLS on every table and `schema_version()` at least `REQUIRED_SCHEMA_VERSION` (`data/database.ts`); a migration the code depends on bumps both. Probe errors are reported as `error`/`timeout`, never with their message.

## Endpoints

- `GET /api/health`: liveness, always `{ "status": "ok" }`.
- `GET /api/ready`: readiness report; 200 only when Supabase answers, every table has RLS on and the schema is current (503 without Supabase settings).
- `/api/calls` (sign-in required): start, `GET /:id`, `/:id/answer`, `/:id/decline`, `/:id/cancel`, `/:id/end`, `/:id/join` (LiveKit token: 10 min, identity = user id so a second device replaces the first, microphone and camera only, no data). Not in the call → 404; changed meanwhile → 409 `CONFLICT`; finished → 410 `GONE`. See `docs/design/02-call-api.md`.
- `POST /api/calls/sweep`: scheduler only (`x-sweep-secret`): rang-out and never-joined calls become missed, calls past 4 hours are ended, and messages stuck `pending` for over 5 minutes become `failed` (`fail_stale_translations()`), and queued provider voice deletes are retried. Each part runs even if another fails. Returns `{ expired, failed, staleTranslations, voiceDeletions }`.
- `POST /api/livekit/webhook`: LiveKit Cloud only (signed with the API secret). `room_finished` ends a call still marked as going. A call reaching a final state closes its LiveKit room.
- `/api/devices` (sign-in required): `POST` registers a phone (`token`, `deviceId`, `platform`, `environment`, `purpose`). An iPhone sends two tokens: `calls` (VoIP, rings) and `messages` (notifications); an Android phone's one FCM token does both. A token moves to another account only from the same install; each person keeps their 5 most recent installs. `DELETE` forgets a token on sign-out.
- `GET /api/features` (sign-in required): `{ calls, translation, voiceCloning }` from `feature_switches` (a missing row is on), cached 15 s per server; can't read → 503. `calls` off: starting and answering are 503 (declining, ending and the sweep still work). `translation` off: messages arrive `failed` with nothing spent, retry is 503, answered calls get no translator. See `docs/design/13-operations.md`.
- `/api/admin` (sign-in required, `admins` table only via `is_admin()`; anyone else, signed out included, 404): `PUT /features/:name { enabled }`, `GET /usage?days=1..90` (counts per UTC day, `admin_usage()`), `GET /audit?limit`. Every admin request writes an `admin_audit` row first (append-only); no row, no action (503).
- A missed call (rang out unanswered) notifies the callee's phones: caller's name, "Missed call" in their language (4 s cap, never fails the action).
- `profiles.last_seen_at` moves forward on any signed-in request, at most once a minute (`touch_last_seen()`, never blocks the request); `PublicPerson.lastSeenAt` carries it.
- New messages notify the reader's phones (Apple notification or FCM, in the reader's language, 4 s cap, never fails the send).
- `/api/me` (sign-in required): `GET` your account (`my_profile()`: name, username, language, phone, guest, voice, when the username can change, today's translation left); `PATCH { name?, lang? }`; `PUT /username { username }` (`set_username()`: 409 taken, 429 within 30 days, 400 placeholder-looking); `DELETE { confirm: "DELETE" }` (`delete_account()`: messages sent, push tokens and the auth user go, the profile stays as a "Deleted account" tombstone). `GET /api/usernames/:username` → `{ available }`. See `docs/design/10-account.md`.
- `/api/me/voice` (sign-in required): `GET` → `{ voice }`; `POST` multipart `audio` + `consent: "true"` → 202 processing, cloned in the background through the `VoiceCloner` interface (`domain/voice-cloner.ts`; none wired yet, so 503); `DELETE` → 204. Attempt ids make the newest upload win (`start_voice_clone`/`finish_voice_clone`); 3 tries a day; `voiceCloning` switch; the 10 MB upload limit is checked after sign-in and the cheap checks (`precheck`), so nothing big is read first. Dropped provider voices go through `voice_deletions`, retried by the sweep. See `docs/design/14-voice.md`.
- `/api/blocks` (sign-in required): `GET` who you blocked, `POST { userId }`, `DELETE /:userId`. Blocking stops messages, calls and new chats both ways, enforced by `private.can_contact` triggers on `messages`, `calls` and `conversation_members` (a deleted account counts as blocked). `POST /api/reports { userId, messageId?, reason, note? }` (20 a day) files a report for review. See `docs/design/11-safety.md`.
- `GET /api/people/:username` (sign-in required): one person by exact username (name, username, language). Someone who blocked you is a 404. `POST /api/people/lookup { phone }`: by full number (30 an hour).
- `GET /api/people/search?q=` (sign-in required): up to 10 people by name or username prefix (`search_people()`), 3–40 characters with a letter, never by phone; you, blocked either way, deleted, guest and placeholder accounts left out; 120 an hour, none for guests. See `docs/adr/0006-people-search.md`.
- `/api/conversations` (sign-in required): `POST { username }` opens the chat (one per pair); `GET` lists chats with the last message or call and unread count; `GET /:id/messages?before|after&limit` is the timeline (messages and calls; `after` catches up oldest first); `POST /:id/messages { text, clientId }` saves (201, or 200 for a resend), then translates with Claude within the sender's daily character budget, `failed` when it can't; `POST /:id/messages/:messageId/retry` translates a `failed` message again (sender only; failed → pending is conditional, so two taps translate once); at most 30 messages a minute per sender per chat (429); `POST /:id/delivered|read { upTo }` moves the ticks forward. Not in the chat → 404. Live updates come from Supabase Realtime. See `docs/design/09-conversations.md`.
- Ringing: a new call rings every callee phone (Apple VoIP push, FCM); answering, declining, cancelling or missing it sends "stop" to all phones but the one that answered.
- Translation: when a call is answered and the two people speak different languages, the backend dispatches the `samesay-translator` LiveKit agent (`translator/`) into the room with each person's language and voice.
