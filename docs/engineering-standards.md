# Engineering standards

Every change, in every session, follows these. They describe how this codebase is already built: match it, don't reinvent it. When a rule and the code disagree, fix the code or ask; don't quietly break the rule. Tooling enforces many of these (`pnpm verify`). The rest are on you.

## How we work

- **Design first.** For anything bigger than a small fix, write a short design (`docs/design/NN-name.md`) with one diagram. The owner approves it, and only then does code start.
- **Explain short and visual.** The owner has ADHD. Give one diagram and a few short lines, never walls of text. Plain words over jargon.
- **Test first (TDD).** Write the failing test, see it fail, write the code, then see it pass. A bug fix starts with a test that reproduces the bug.
- **Small commits, each green.** Keep `pnpm verify` passing between steps. Other sessions share this checkout's commit gate, so a red tree blocks them.
- **Review big changes.** Run the security and architecture reviewers (subagents) on large work. Every finding gets fixed, or acknowledged with a reason. Track findings in `docs/hardening-backlog.md`.
- **Git.** Work on a feature branch, never commit to `main` directly. Stage files by name, never `git add -A` in a shared checkout. Never push without being asked. Never use `--no-verify`.

## Structure and consistency

- **Layers** follow `backend/ARCHITECTURE.md` and `backend/architecture.js`: `routes` → `features` → `domain`; `features` → `data`/`services`. A feature never imports another feature. Code shared by two features moves down a layer.
- **Shared shapes** live in `packages/contracts` and nowhere else: anything the backend, translator and apps must agree on, such as names, message shapes, identities and topics.
- **Wiring** happens only in `src/index.ts`. `src/app.ts` builds the app from injected dependencies, with no side effects.
- **New features** are always created with `pnpm --filter @samesay/backend new:feature <name>`.
- **Factories:** `createThing(deps)` returns the configured function or object. Inject `now`, `fetch`, stores, senders and loggers so tests can pass fakes.
- **Copy the closest existing file.** A new store looks like `call-store.ts`, a new sender like `apns.ts`, a new route like `routes/calls.ts`.
- **Naming:** kebab-case files, PascalCase types, camelCase values, UPPER_CASE module constants.
- **Comments** explain why, not what. Keep functions small.
- **No escape hatches:** no `any`, no `eslint-disable`, no `@ts-*`. Tests are never weakened.
- **User-facing text** is plain, sentence case, and says what happened and what to do.

## Security (fail closed)

- **Deny when unsure.** A bad or missing token gets 401. A check that can't run (timeout, outage, odd answer) gets 503, never a pass.
- **Sign-in on every route**, plus the per-person rate limit. The only exceptions are `/api/health`, `/api/ready`, webhooks verified by signature, and scheduler endpoints guarded by a secret compared in constant time.
- **Strangers get 404**, the same as for something that doesn't exist, so ids can't be probed.
- **zod checks every input and every external response:** request bodies, params, database rows and vendor answers. Odd data is an outage (503), never trusted.
- **The server is the only writer.** Apps read through RLS. Hide sensitive columns, or drop them if nothing needs them. Server-only SQL functions are `security definer`, use `set search_path = ''`, and are granted to `service_role` only.
- **Least privilege for tokens:** short-lived and scoped. LiveKit tokens last 10 minutes, cover one room, and allow only microphone and camera.
- **Secrets** are read only through `src/config/env.ts`. They're documented in `.env.example`, never in code, and never pasted into chat. Production refuses to start without its required settings.
- **Logs never contain** secrets, tokens, phone numbers, names or message text. Ids and states only.
- **Cost controls:** anything that spends money (translation, voices, push) has a per-person limit, and guests get a smaller one.
- **CORS** allows only the origins listed in `ALLOWED_ORIGINS`.

## Reliability

- **Every external call has a timeout:** database 5 s, LiveKit 5 s, push 4 s, AI 8 s. A slow service can never hang a request.
- **Side effects never fail the main action.** Ringing, the translator, push and room closing never reject; they log instead. They also never hold up the reply.
- **First writer wins.** State changes are conditional updates (`updateIfState`). A race loser gets the true reason: 409 if the thing changed, 410 if it's finished.
- **Idempotent writes.** Anything a client may resend carries a client id, and a repeat changes nothing.
- **Nothing stays stuck.** Anything that can be abandoned (a ringing call, a crashed app) gets a sweep, a webhook or a maximum age.
- **Swallow only the expected.** Catch only "already changed" and "ended" errors (`ConflictError`, `GoneError`). Everything else is logged and surfaced.

## Logging

- **Use the app logger** (`lib/logger.ts`). The request id and user id are added automatically (`lib/log-context.ts`).
- **One event line per state change** (for example "call state changed", with ids and the from/to states), so a flow can be traced and measured.
- **Log levels:** `error` when something failed, `warn` when it degraded, `info` for events.

## Database

- **Every change is a migration file** (`supabase/migrations/<timestamp>_<name>.sql`): applied to `samesay-dev`, committed, and never edited in the dashboard. Regenerate `backend/src/data/database-types.ts` after each one.
- **RLS on every table.** `/api/ready` fails if any table lacks it.
- **Rules that must hold under races live in SQL,** with locks taken in a fixed order (see `start_call`, `register_device`).
- **pgTAP tests** in `supabase/tests/` cover every function and policy. Check them on `samesay-dev` inside a rolled-back transaction, and CI runs them on a fresh database.

## Testing

- Every feature file has a colocated `*.test.ts`.
- **Prefer real-behaving fakes** (in-memory stores, a fake `fetch`) over mocks.
- **Test the failure paths, not only the happy one:** timeouts, outages becoming 503, races, strangers, limits, and bad input.
- **API tests** go through the app (`app.test.ts`) and check status codes and the error envelope.

## Dependencies

- **Pin exact versions** of the newest stable release that is at least a day old. Respect pnpm's `minimumReleaseAge`, and never add exclusions to get around it.
- **Leave install scripts off** unless a package truly needs one (`allowBuilds`). Note the reason in a comment.
- **Run `pnpm audit --prod`.** Fix or record moderate and higher findings.

## Docs

- **New endpoint:** update the Endpoints section of `backend/ARCHITECTURE.md`.
- **New rule or decision:** run `/update-rules`. It goes in this file, or in an ADR if it's a trade-off.
