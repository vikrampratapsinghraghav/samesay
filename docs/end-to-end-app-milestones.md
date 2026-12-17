# End-to-End App Milestones Tracker

Delivery plan for the Samesay rebuild: English ⇄ Uzbek chat and calls, each person heard in their own language and voice. Covers the full lifecycle: backend, web, mobile, database, security, QA, CI/CD and release.

- Milestones run in the order listed. A milestone starts only when its Entry Criteria are met.
- Subtasks inside a milestone may run in parallel only when they do not block each other.
- A milestone is **Done** only when every Exit Criterion is met and its verification evidence (commands and results, PR links) is recorded under it.
- Backend work follows `CLAUDE.md` and `backend/ARCHITECTURE.md`. A failing gate means fix the code, not the rule.
- `voice-bridge/` is the reference for current behaviour only. Nothing is copied from it without passing the same gates as new code.

Status values: `Not Started` · `In Progress` · `Done`.

---

## 1. Product and Architecture Foundations

**Objective**
Fix the MVP scope, the system boundaries and the architecture rules before feature work, so every later milestone builds on agreed contracts.

**Subtasks**
- [x] Create the pnpm monorepo with `backend/` (Hono + TypeScript, Node 24).
- [x] Document backend layers, pipeline, error contract and fail-closed rules in `backend/ARCHITECTURE.md`.
- [x] Make `backend/architecture.js` the single source of truth for layers, placement and naming.
- [x] Set up the local gates (lefthook pre-commit and pre-push run `pnpm verify`) and CI (`ci.yml`, `pr-checklist.yml`).
- [ ] Write the MVP scope: user roles (user, guest), core flows (sign-in, chat, translated message, call, voice clone), and what is out of scope.
- [ ] Record ADRs for the web stack, the mobile shell (Capacitor) and hosting (Vercel), each with the alternatives considered.
- [ ] Map every `voice-bridge` endpoint and table to its milestone, or mark it dropped.
- [ ] Create the GitHub repository and enable branch protection on `main` (require CI and the PR checklist; no direct pushes).

**Dependencies**
None.

**Entry Criteria**
- The rebuild is approved and `voice-bridge/` is available read-only.

**Exit Criteria**
- An MVP scope document and ADRs are merged under `docs/`.
- Every `voice-bridge` feature is mapped to a milestone or explicitly dropped.
- Branch protection is active, and a test PR with an unticked checklist is blocked.
- `pnpm verify` is green on `main`.

**Owner**
Project owner.

**Status**
In Progress.

**Risks and Mitigations**
- *Scope creep from parity with the old app.* → Only items in the MVP scope document enter milestones 2–9. Anything else goes to the Decision Log as deferred.
- *Architecture drift across sessions.* → Rules count only once tools enforce them (see Cross-Cutting Standards).

---

## 2. Backend Platform and Security Baseline

**Objective**
Get the backend ready for production-grade features: validated config, a consistent error contract, guards that deny when unsure, and one adapter per external service.

**Subtasks**
- [x] Env contract in `src/config/env.ts`: required vs optional values, production rules, startup stops on invalid config.
- [x] `AppError` hierarchy and client error envelope (`src/errors/`).
- [x] Middleware in a fixed order: request id → request log → secure headers → body limit → routes → 404/error handlers.
- [x] `requireAuth` / `requireQuota` guard interfaces that deny when unsure, with deny-all defaults.
- [x] `/api/health` (liveness) and `/api/ready` (readiness, 503 until the database is confirmed).
- [ ] Session model: issue, verify and revoke server sessions. A real `AuthVerifier` backed by Supabase Auth.
- [ ] A real `QuotaStore`: atomic database-backed spending, with refunds or idempotent spending for calls that land after the timeout.
- [ ] Rate limiter shared across serverless instances (database or KV), replacing per-instance limits.
- [ ] Service adapters in `src/services/` (Claude, ElevenLabs, LiveKit, Twilio Verify, APNs): an interface, a timeout and a zod-checked response for each, plus typed errors.
- [ ] Request-body validation helper for routes (zod → `ValidationError` with details), reused by every route.
- [ ] CORS policy listing the exact web and app origins.
- [ ] Vercel deployment entry for the Hono app, with preview and production environments.

**Dependencies**
Milestone 1 (architecture rules and gates).

**Entry Criteria**
- `backend/ARCHITECTURE.md` and `architecture.js` are merged; `pnpm verify` is green.

**Exit Criteria**
- Every paid or privileged route sits behind `requireAuth` and `requireQuota`. Tests prove 401/429/503 on a missing, used-up or unavailable dependency.
- Every external call goes through a `services/` adapter, with timeout and validation tests.
- A preview deployment answers `/api/health` with 200 and `/api/ready` with the expected status.
- `pnpm verify` is green, and the evidence is linked here.

**Owner**
Backend.

**Status**
In Progress.

**Risks and Mitigations**
- *Paid APIs called without quota when the database is down.* → Quota spending refuses requests (503) when it can't check; covered by guard tests.
- *Per-instance rate limits are bypassed on serverless.* → Shared limiter required before Milestone 9.
- *Vendor response shapes change.* → Adapters validate with zod and map failures to typed errors, never passing raw vendor errors to clients.

---

## 3. Data Model, Migrations, and Access Control

**Objective**
Define every table, policy and RPC in versioned migrations, with row-level security on every table, so the database is reproducible and least-privilege.

**Subtasks**
- [ ] Baseline migration covering every table (profiles, conversations, messages, calls, voices, push tokens, usage, client errors), its RLS policies and core RPCs.
- [ ] RLS enabled on every table. Policies written per role: owner, conversation member, server only.
- [ ] Contact discovery limited to known contacts, with a per-user daily cap and no phone numbers returned (old audit SEC-1).
- [ ] People listing limited to people you've chatted with or your phone contacts (old audit SEC-3).
- [ ] Voice-clone consent table recording the consent version and time, required by the clone route (old audit SEC-5).
- [ ] `DatabaseHealth` implementation (ping plus an RLS-on-every-table check) wired into `databaseProbe` in `src/index.ts`.
- [ ] Data-layer repositories in `src/data/` behind interfaces. The service-role key is used on the server only.
- [ ] CI check that fails when any public table has RLS turned off.
- [ ] Account deletion that removes or anonymises every user-owned row.

**Dependencies**
Milestone 2 (config, guards and adapter pattern).

**Entry Criteria**
- Supabase project exists for preview and production; `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are set in the deployment environments.

**Exit Criteria**
- `supabase db reset` on an empty project reproduces the full schema from migrations alone.
- The RLS CI check passes, and a deliberate RLS-off migration fails it.
- `/api/ready` returns 200 in preview with `database: { ok: true }`.
- Repository tests pass with fakes, and integration tests against a local Supabase pass.

**Owner**
Backend.

**Status**
Not Started.

**Risks and Mitigations**
- *A table ships without RLS.* → CI RLS check plus the readiness probe both fail closed.
- *Migrations drift from the live database.* → No dashboard edits. Every change is a migration in a PR.
- *Contact enumeration.* → Caps, no phone numbers returned, guests blocked.

---

## 4. Web Core Flows (Auth, Chat, Translation)

**Objective**
Ship the web client's core loop: sign in, open a chat, send a message, and receive it translated in real time. Phone-first and accessible.

**Subtasks**
- [x] Scaffold the web app with the stack from the Milestone 1 ADR, its own `verify` gate, and a design system (`DESIGN.md`, tokens, primitives). *Done in `app/` (React + Vite + TS): Warm chat v1.2 tokens, font, icons and UI components (`docs/design/warm-chat/`, `app/src/design/`, `app/src/components/ui/`); `pnpm verify` covers it.*
- [ ] Sign-in: phone (Twilio Verify), email, and guest with guest quotas. A loading, empty and error state on every screen.
- [ ] Chat list and conversation view with Supabase Realtime updates and read state.
- [ ] Message send: translate through the backend route (`features/translate-text`), then insert. Show original and translation.
- [ ] Settings: language, translation on/off, sign-out, account deletion.
- [ ] Accessibility: 16px+ inputs, 44×44 touch targets, labelled controls, focus management in sheets, contrast meeting WCAG AA.
- [ ] Client error reporting to the backend `client-log` route, rate-limited.

**Dependencies**
Milestone 3 (schema, RLS, repositories); Milestone 2 (auth, quota, translation adapter).

**Entry Criteria**
- Auth and translation routes are live in preview behind guards; RLS policies for conversations and messages are merged.

**Exit Criteria**
- An end-to-end test covers sign-in → send message → other user receives the translation, against preview.
- Screens pass a design review at 375px in light and dark, with no score below 9.
- Web `verify` and backend `verify` are green.

**Owner**
Web.

**Status**
In Progress.

**Risks and Mitigations**
- *Translation latency hurts chat feel.* → A pending bubble right away; translation timeout with a visible retry state.
- *Guest abuse of paid translation.* → Guest budget enforced server-side by `requireQuota`.
- *The client writes data the server should own.* → RLS limits client writes to the user's own rows; privileged writes go through backend routes.

---

## 5. Calling Stack and Realtime Infrastructure

**Objective**
Deliver translated voice calls: each person hears the other in their own language, in the speaker's cloned voice, with reliable call setup and teardown.

**Subtasks**
- [ ] LiveKit token route, allowed only for call members and denied if the check errors (old audit SEC-4).
- [ ] Per-sentence pipeline: speech-to-text → translate → text-to-speech, through `services/` adapters with timeouts.
- [ ] Voice cloning with recorded consent; voice deletion.
- [ ] Call lifecycle states (ringing, joined, ended, missed, cancelled) recorded in `calls`. The callee is rung only after the caller joins (old audit FUN-1).
- [ ] Same-language or translation-off peers hear the original audio at full volume, with no translation spend (old audit FUN-2).
- [ ] Ring limits per caller → callee pair, enforced in the database.
- [ ] Web call UI: lobby, controls with `aria-pressed`, captions, reconnect state.

**Dependencies**
Milestone 4 (signed-in users, conversations); Milestone 3 (calls table, RLS).

**Entry Criteria**
- LiveKit, ElevenLabs and Claude adapters pass contract tests; conversation membership is queryable server-side.

**Exit Criteria**
- Two test accounts complete a translated call in preview, and the outcome is recorded correctly in each lifecycle state.
- Pipeline unit tests cover a timeout or failure at each stage, each showing a visible degraded state.
- The cost per call minute is measured and recorded here.

**Owner**
Backend + Web.

**Status**
Not Started.

**Risks and Mitigations**
- *Pipeline latency makes calls unusable.* → Per-stage timeouts, streaming TTS, and latency measured per stage before Milestone 9.
- *Voice cloning without consent.* → Server refuses to clone without a stored consent record.
- *Ring spam.* → Database-enforced per-pair limits; only known contacts can ring.

---

## 6. Mobile Integration (Capacitor + iOS + Android parity)

**Objective**
Wrap the web client as iOS and Android apps with native sign-in, contacts and call ringing, matching web behaviour.

**Subtasks**
- [x] Capacitor projects for iOS and Android consuming the web build output. *`app/ios`, `app/android`, `pnpm --filter @samesay/app cap:sync`; version 1.1.0, build 1000 (above the live 1.0.8). Not uploaded until M6.*
- [ ] Native phone sign-in and contacts plugins behind one JavaScript interface.
- [ ] iOS: PushKit VoIP push + CallKit ringing; push-token registration route.
- [ ] Android: matching full-screen call notification and ringing behaviour.
- [x] Safe areas, dynamic viewport height, no tap flash, no input zoom. *`app/src/design/base.css` (`env(safe-area-inset-*)`, `100dvh`, no tap highlight); inputs are 17px. Not yet checked on a real device.*
- [ ] CI builds for iOS (TestFlight) and Android (internal track).
- [ ] A parity checklist: every web flow verified on both platforms.

**Dependencies**
Milestone 5 (calls and ringing on the server); Milestone 4 (web flows).

**Entry Criteria**
- The web core flows and calls pass their exit criteria in preview.

**Exit Criteria**
- TestFlight and Android internal builds install and complete sign-in → chat → call on real devices.
- Lock-screen ringing works on iOS and Android, and declined or cancelled calls are recorded correctly.
- Every item on the parity checklist is ticked, with screenshots linked.

**Owner**
Mobile.

**Status**
In Progress.

**Risks and Mitigations**
- *VoIP push rejected by Apple review.* → Every VoIP push reports a CallKit call; review notes describe ringing.
- *Platform drift.* → One JavaScript interface over native plugins; a parity checklist before each release.
- *The local Xcode is too old.* → iOS builds run only in CI.

---

## 7. Observability, Admin, and Operational Controls

**Objective**
See and control the running system: structured logs, error tracking, usage and cost visibility, and an admin view with least-privilege access.

**Subtasks**
- [ ] Log drain from the deployment to a log store, with request-id correlation from client to server.
- [ ] Server errors and client errors stored with a reference ID shown to users.
- [ ] Usage and cost dashboard: translations, text-to-speech characters, speech-to-text minutes and call minutes per day, against budgets.
- [ ] Admin routes behind an admin-only guard, denied by default, with every admin action written to an audit log.
- [ ] Alerts: readiness failing, 5xx rate, quota-store unavailable, daily spend over threshold.
- [ ] Kill switches: disable translation, cloning or calls without a deploy.

**Dependencies**
Milestone 5 (all paid paths exist); Milestone 3 (tables for errors and usage).

**Entry Criteria**
- All paid routes emit structured logs with request IDs and spend units.

**Exit Criteria**
- A test alert fires for each alert rule and reaches the owner.
- Flipping each kill switch blocks its feature with a 503 envelope, as proven by tests.
- The admin view is reachable only by admin accounts; tests prove a non-admin gets 403.

**Owner**
Backend.

**Status**
Not Started.

**Risks and Mitigations**
- *Logs leak secrets or personal data.* → The logger redacts secret-looking keys and logs paths only. Review before adding fields.
- *Cost runaway.* → Daily budgets, spend alerts and kill switches.

---

## 8. Quality Engineering and Automated Verification

**Objective**
Prove behaviour automatically at every layer, so regressions fail CI before review.

**Subtasks**
- [ ] Route tests for every endpoint (auth, quota, validation, success, error envelope).
- [ ] Contract tests for each `services/` adapter against recorded vendor responses.
- [ ] Integration tests for `data/` repositories and RLS policies against local Supabase.
- [ ] End-to-end tests: sign-in, chat with translation, call setup, account deletion.
- [ ] Coverage threshold enforced in `verify` for `features/`, `middleware/` and `data/`.
- [ ] Generator test for `new:feature` (generated output passes `verify`).
- [ ] Flaky-test policy: quarantine with an issue link, fixed within one milestone.

**Dependencies**
Milestones 2–7 (the code under test). Starts alongside Milestone 4 and closes before Milestone 9.

**Entry Criteria**
- Each milestone's tests are written test-first as features land. This milestone closes the gaps that remain.

**Exit Criteria**
- Every endpoint has route tests; every adapter has contract tests; RLS integration tests pass.
- The end-to-end suite passes in CI against preview on every PR to `main`.
- The coverage threshold is active in `verify` and met.

**Owner**
QA + all owners.

**Status**
Not Started.

**Risks and Mitigations**
- *Tests coupled to vendors are slow or flaky.* → Contract tests use recorded responses; live checks only in a scheduled job.
- *Coverage chased instead of behaviour.* → The threshold applies only to logic layers; reviewers check that assertions test outcomes.

---

## 9. Production Hardening and Release Gate

**Objective**
Pass a fixed release gate covering security, performance, reliability, store readiness and rollback before production traffic.

**Subtasks**
- [ ] Full security audit (`/security-audit`): auth, authorisation, injection, secrets, dependencies, headers, CORS.
- [ ] Load test of chat and call setup at the target concurrency; record p95 latency per route.
- [ ] Rate limits and quotas checked under load; all paid routes refuse requests when they can't check (no fail-open path).
- [ ] Production env complete: `loadEnv` passes, and `/api/ready` returns 200.
- [ ] Rollback plan tested: redeploy previous build, roll back a migration safely.
- [ ] Privacy policy, support page and store listings updated for phone sign-in, contacts, voice cloning and ringing.
- [ ] App Store and Play submissions with review notes.

**Dependencies**
Milestones 1–8, all Done.

**Entry Criteria**
- Every earlier milestone is Done with evidence; no open High-severity findings.

**Exit Criteria**
- The security audit has no open Critical or High findings.
- p95 latency targets are met and recorded here.
- A rollback drill was completed in preview and its duration recorded.
- Store builds are approved; production deploy is green; `/api/ready` returns 200 in production.

**Owner**
Project owner.

**Status**
Not Started.

**Risks and Mitigations**
- *Store rejection delays launch.* → Submit early to TestFlight and Play internal testing; review notes prepared from Milestone 6.
- *Late security findings.* → Security checks run in every milestone; this gate confirms, it does not discover.

---

## 10. Post-Launch Guardrails and Maintenance Cadence

**Objective**
Keep production safe and current after launch, on a fixed cadence of updates, reviews and incident response.

**Subtasks**
- [ ] Weekly: review Dependabot/`pnpm audit` updates; update to the latest stable versions with exact pins.
- [ ] Weekly: review alerts, error log trends and spend against budget.
- [ ] Monthly: rotate the most sensitive secrets on schedule; review admin audit log.
- [ ] Per release: re-run the Milestone 9 gate for changed areas.
- [ ] Incident runbook: triage, kill switch, rollback, user communication, postmortem within 48 hours.
- [ ] Quarterly: review `ARCHITECTURE.md` and `architecture.js` against the code; record changes via `/update-rules`.

**Dependencies**
Milestone 9 (production live).

**Entry Criteria**
- Production launch completed; alerts and kill switches active.

**Exit Criteria**
- Ongoing milestone. It stays In Progress while the app is live. Each cadence run is recorded with a date and outcome.

**Owner**
Project owner.

**Status**
Not Started.

**Risks and Mitigations**
- *Dependency rot or unpatched CVEs.* → Weekly audit plus CI `pnpm audit --prod` blocking merges.
- *Standards erode under hotfix pressure.* → Hotfixes go through the same gates; any exception is noted in the PR under "Policy exceptions".

---

## Cross-Cutting Standards

These apply to every milestone. Each is enforced by the tool named.

- **Reuse rule:** if code is reused by 2+ features, extract it to the shared layer (`domain/`, `lib/`, `data/` or `services/`) in the same PR. *Enforced by:* ESLint's ban on imports between features; the PR checklist item "Reuse placement confirmed".
- **Security rule:** fail closed when dependency, auth, quota or data state is uncertain. Deny (401/403/429/503); never allow by default. *Enforced by:* guard and readiness tests; `requireAuth`, `requireQuota` and `/api/ready` behaviour.
- **Contract rule:** changes to the API error envelope (`{ error: { code, message, requestId, details? } }`) need explicit approval, recorded in the Decision Log and in the PR's "Policy exceptions". *Enforced by:* `errorEnvelopeSchema` tests; review.
- **Enforcement rule:** a standard is active only when tooling enforces it (CI, lint, `check:architecture`, tests or hooks). A rule that exists only in docs is a proposal until it is enforced.

---

## Verification Commands

Run from the repository root. A milestone's evidence includes the output of the relevant commands.

```sh
pnpm --filter @samesay/backend lint
pnpm --filter @samesay/backend typecheck
pnpm --filter @samesay/backend test
pnpm --filter @samesay/backend verify
pnpm verify
```

- `pnpm --filter @samesay/backend verify` runs the architecture check, lint (0 warnings), format check, typecheck, tests and knip.
- `pnpm verify` runs `verify` in every workspace package. Pre-commit, pre-push and CI run it.

---

## Decision Log

| # | Decision | Status |
|---|---|---|
| 1 | Enforcement authority order: **CI > lint > hooks > docs**. When they disagree, the higher one wins, and the lower one is fixed to match. | Accepted |
| 2 | Milestones run in order, following their dependencies. Subtasks run in parallel only when they don't block each other. | Accepted |
| 3 | No milestone is complete without verification evidence (command output, test results, PR links) recorded under it. | Accepted |

New decisions are appended here with the next number and date. A decision that changes a rule also updates `architecture.js`, `backend/ARCHITECTURE.md` and `CLAUDE.md` in the same PR.

---

## Scope Boundaries

- **Included:** end-to-end app delivery from architecture to release readiness: backend, web, mobile, database, security, QA, CI/CD, release and post-launch maintenance for the MVP.
- **Excluded:** speculative features outside the MVP and release baseline. They are logged as deferred in the Decision Log and enter a milestone only after the MVP scope document is changed.
