# Samesay

English ⇄ Uzbek chat and calls, each person heard in their own language and voice. This repo is a clean rebuild; `voice-bridge/` is the old app, kept read-only as a reference (git-ignored, own repo).

## Layout
- pnpm workspace. `backend/`: Hono + TypeScript API on Node 24. `translator/`: LiveKit agent that interprets each call (speech to text → Claude → voice), dispatched by the backend when a call is answered. `packages/contracts/`: what backend, translator and apps agree on (agent name, dispatch metadata, LiveKit identity, data topics); change it there, never copy it.
- `apps/mobile/`: the native iPhone app (React Native + Expo SDK 58, version 2.0.0, same app id). Rules: `apps/mobile/CLAUDE.md`, `ARCHITECTURE.md`, `DESIGN.md`; decisions in `docs/adr/`.
- `packages/core/`: what the apps share and is not UI: API client, sign-in, live events, TanStack Query hooks, helpers, mock backend. No React Native or DOM imports.
- `app/`: the Samesay app (React + Vite + TypeScript, wrapped for iPhone and Android with Capacitor 8; app id `com.vikrampratap.voicebridge`). Design: `docs/design/08-app.md`; folders `src/screens`, `src/calls`, `src/api`, `src/lib`; env vars documented in `app/.env.example`.
- Read `backend/ARCHITECTURE.md` before any backend change: layers, features, shared code, naming, enforcement, pipeline, error contract, fail-closed rules.
- Structure rules live in `backend/architecture.js` (single source of truth); ESLint and `check:architecture` read it.
- `src/app.ts` builds the app (`createApp(deps)`) with no side effects; `src/index.ts` is the only boot/env/wiring place.
- Env vars are read only through `src/config/env.ts` (zod, fails fast). Client errors always use `src/errors/envelope.ts`; guards deny when unsure.

## Commands
- `pnpm --filter @samesay/backend dev`: run locally
- `pnpm --filter @samesay/translator dev`: run the translator against LiveKit Cloud (needs `translator/.env`)
- `pnpm --filter @samesay/mobile verify` / `new:feature <name>` / `prebuild`: the native app (see `apps/mobile/CLAUDE.md`)
- `pnpm --filter @samesay/app dev`: run the app in a browser (needs `app/.env.local`)
- `pnpm --filter @samesay/app cap:sync`: build the app and copy it into the iOS and Android projects
- `pnpm --filter @samesay/app exec cap open ios` / `cap open android`: open the native project in Xcode / Android Studio
- `pnpm --filter @samesay/backend new:feature <kebab-name>`: scaffold a feature (always use it; never hand-make feature folders)
- `pnpm verify`: architecture check + lint (0 warnings) + format + typecheck + tests + knip. Pre-commit, pre-push and CI run it.

## Backend rules (machine-enforced; a failing gate means fix the code, not the rule)
- Imports only go downward (`routes` → `features` → `domain`; `features` → `data`/`services` interfaces). A feature never imports another feature.
- Code reused by 2+ features moves to `domain/`, `lib/`, `data/` or `services/` in the same PR.
- Files and folders kebab-case; types PascalCase; functions/variables camelCase (module constants UPPER_CASE).
- One folder per feature in `src/features/<name>/`; every feature file has a colocated `<file>.test.ts`.
- No `any`, no `eslint-disable`, no `@ts-*` suppressions, no `--no-verify`. A genuine exception: note it in the PR under "Policy exceptions" and change `architecture.js` + `ARCHITECTURE.md` together.

## Other rules
- Validate every request body and external response with zod.
- Bug fix = failing test first. Never delete, skip or weaken a test.
- No secrets in code; document vars in `backend/.env.example`.
- Pin exact versions of the latest stable releases (`npm view <pkg> version`).
- PRs use `.github/PULL_REQUEST_TEMPLATE.md`; CI fails a PR with an unticked checklist.

## Engineering standards
- Every change follows `docs/engineering-standards.md`: process, consistency, security, reliability, logging, database, testing, dependencies.

@docs/engineering-standards.md

## Working style
- Short replies: the point first, then at most 5 bullets.
- Plan before non-trivial changes; small focused commits.
