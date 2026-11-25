# Samesay

English ⇄ Uzbek chat and calls, each person heard in their own language and voice. This repo is a clean rebuild; `voice-bridge/` is the old app, kept read-only as a reference (git-ignored, own repo).

## Layout
- pnpm workspace. `backend/`: Hono + TypeScript API on Node 24.
- Backend layers, pipeline, error contract and fail-closed rules: `backend/ARCHITECTURE.md`. ESLint enforces the layer rules.
- `src/app.ts` builds the app (`createApp(deps)`) with no side effects; `src/index.ts` is the only boot/env/wiring place.
- Env vars are read only through `src/config/env.ts` (zod, fails fast).
- Client errors always use the envelope in `src/errors/envelope.ts`; guards deny when unsure.

## Commands
- `pnpm --filter @samesay/backend dev`: run locally
- `pnpm verify`: lint + format check + typecheck + tests + knip (pre-commit hook and CI run it)

## Rules
- TypeScript strict; no `any`. Validate every request body and external response with zod.
- Tests next to code (`name.test.ts`); bug fix = failing test first. Never weaken a test.
- No secrets in code; document vars in `backend/.env.example`.
- Pin exact versions of the latest stable releases (`npm view <pkg> version`).

## Working style
- Short replies: the point first, then at most 5 bullets.
- Plan before non-trivial changes; small focused commits.
