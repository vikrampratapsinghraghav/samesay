# 0005: The mobile app's structure is machine-checked

Status: accepted (2026-12-10)

## Context
Several sessions build the app in parallel. Without gates, layers blur and features couple.

## Decision
`apps/mobile/architecture.mjs` is the single source of the layer rules; ESLint (`eslint-plugin-boundaries`, import bans) and `scripts/check-architecture.mjs` read it. Features are scaffolded with `new:feature`. Details: `apps/mobile/ARCHITECTURE.md`.

Deviations from `docs/plans/mobile-architecture.md`, on purpose:
- Coverage is gated at 80% lines over all of `src` (stricter than `features/*/model` only; a per-folder glob fails while no model files exist).
- The config files are `.mjs` (`architecture.mjs`, `eslint.config.mjs`) so Node loads them without guessing the module type.
- Onboarding (profile, setup) is its own route group, `(onboarding)`, so the gate can show it on its own.

## Consequences
A failing gate means fix the code, not the rule; a real exception changes `architecture.mjs` and `ARCHITECTURE.md` together.
