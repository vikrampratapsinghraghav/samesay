# Samesay iPhone app (React Native + Expo)

The native app that replaces `app/` (Capacitor). Same bundle id `com.vikrampratap.voicebridge`, team `6SS66MSQXJ`, version 2.0.0. iPhone first; Android code stays compatible but is not wired (no FCM).

Read before changing anything: `ARCHITECTURE.md` (layers, rules, testing), `DESIGN.md` (tokens, components), `docs/adr/` (decisions).

## Commands (from the repo root)

- `pnpm --filter @samesay/mobile verify`: architecture check + lint (0 warnings) + format + typecheck + tests with coverage
- `pnpm --filter @samesay/mobile new:feature <kebab-name>`: scaffold a feature (always; never hand-make feature folders)
- `pnpm --filter @samesay/mobile prebuild`: generate `ios/` (git-ignored, never edit it; change `app.config.ts` or `plugins/`)
- `pnpm --filter @samesay/mobile ios`: build and run on a simulator or phone (macOS + Xcode 26)
- `pnpm --filter @samesay/mobile start`: Metro for a dev build
- TestFlight: push a `mobile-testflight-2.0.0-<n>` tag (`.github/workflows/mobile-testflight.yml`). Never submit to the App Store.

## Rules (machine-checked: a failing gate means fix the code, not the rule)

- `app/` routes only render a feature screen (≤ 25 lines, import a feature's `index.ts` only).
- Imports go down: routes → features → ui / platform / app-shell / config → `@samesay/core`. A feature never imports another feature.
- Native libraries only in `src/platform`, each behind an interface with a fake.
- Styles only from `src/ui` tokens and primitives; no raw colours outside `src/ui/theme`.
- Every source file has a colocated test. Files ≤ 300 lines, functions ≤ 50 lines.
- No `any`, no `eslint-disable`, no `@ts-*`. Tests are never skipped or weakened.
- API calls go through `@samesay/core` query hooks, never `fetch`.
- Logs never contain phone numbers, names, tokens or message text.
- Pin exact versions. Expo SDK packages use the version the SDK pins (`npx expo install --check`).
