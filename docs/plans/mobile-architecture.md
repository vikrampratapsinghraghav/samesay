# Samesay mobile: architecture, quality and enforcement

This becomes `apps/mobile/ARCHITECTURE.md` in M1. The rules are machine-checked; a failing gate means fix the code, not the rule.

## 1. Folder structure

```
samesay/
├── apps/
│   └── mobile/
│       ├── app/                         # Expo Router: routes ONLY (thin, 5–20 lines each)
│       │   ├── _layout.tsx              # providers + auth gate
│       │   ├── (auth)/welcome.tsx  phone.tsx  code.tsx  profile.tsx  setup.tsx
│       │   ├── (main)/(tabs)/chats.tsx  calls.tsx  settings.tsx
│       │   ├── (main)/chat/[id].tsx  new-chat.tsx  call/[id].tsx
│       │   └── +not-found.tsx
│       ├── src/
│       │   ├── features/                # one folder per feature, public API via index.ts
│       │   │   ├── auth/
│       │   │   │   ├── screens/         # phone-screen.tsx (+ .test.tsx)
│       │   │   │   ├── components/      # code-input.tsx (+ .test.tsx)
│       │   │   │   ├── hooks/           # use-sign-in.ts (+ .test.ts)
│       │   │   │   ├── model/           # pure logic: validate-phone.ts (+ .test.ts)
│       │   │   │   └── index.ts
│       │   │   ├── chat/  people/  calls/  settings/  safety/
│       │   ├── ui/                      # design system: the ONLY place styles live
│       │   │   ├── theme/               # tokens.ts (colour, space, type, radius), light/dark
│       │   │   ├── primitives/          # text, button, input, avatar, list-row, sheet, screen, icon
│       │   │   └── index.ts
│       │   ├── platform/                # native adapters behind interfaces
│       │   │   ├── call-kit/            # CallKit / ConnectionService
│       │   │   ├── voip-push/           # PushKit token + incoming push
│       │   │   ├── notifications/       # APNs / FCM messages
│       │   │   ├── audio-session/       # speaker / earpiece / Bluetooth
│       │   │   ├── secure-store/        # Keychain / Keystore
│       │   │   ├── permissions/  haptics/
│       │   │   └── index.ts             # interfaces + fakes for tests
│       │   ├── app-shell/               # QueryClient, theme, session, error boundary, logger
│       │   └── config/env.ts            # zod-validated public config, fails fast
│       ├── plugins/                     # Expo config plugins (VoIP entitlement, background modes)
│       ├── e2e/                         # Maestro flows: sign-in, chat, search, call
│       ├── app.config.ts  eslint.config.js  jest.config.ts  tsconfig.json
│       ├── architecture.js              # layer rules: single source for lint + checks
│       ├── CLAUDE.md  ARCHITECTURE.md  DESIGN.md
├── packages/
│   ├── core/src/                        # shared, framework-light TypeScript
│   │   ├── api/        # http client, endpoints, error envelope
│   │   ├── schemas/    # zod for every request/response
│   │   ├── queries/    # TanStack Query hooks + keys
│   │   ├── session/    # token lifecycle (storage injected, never imported)
│   │   └── lib/        # phone, languages, format-time
│   └── contracts/                       # unchanged
├── backend/  translator/  supabase/     # unchanged
└── docs/adr/                            # one file per decision
```

## 2. Layers and dependency rules

```
app/ (routes)  →  features/*  →  ui/ , platform/ , app-shell/  →  packages/core  →  packages/contracts
```
- Imports only go downward. A feature never imports another feature; shared code moves to `core`, `ui` or `platform`.
- `app/` routes only render a feature screen; no logic and no fetching.
- Screens call hooks from `core/queries`, never `fetch`.
- `ui/` knows nothing about features or the API.
- `core` has no React Native or Expo imports, so it stays testable in plain Node. Native things (secure storage, push) are passed in as interfaces.
- `platform/` wraps every native module behind an interface plus a fake. Features never import a native library directly.
- Checked by `eslint-plugin-boundaries` reading `architecture.js`, plus a `check:architecture` script.

## 3. Security
- Session tokens live only in **Keychain/Keystore** (expo-secure-store), never in AsyncStorage or logs.
- No secrets in the app. Only publishable values (API URL, Supabase publishable key, LiveKit URL) go through `config/env.ts`, which fails fast.
- Every response is validated with zod before use; unknown fields are dropped.
- HTTPS only (ATS on, no exceptions). LiveKit tokens are short-lived and minted by the backend per call.
- Deep links and push payloads are untrusted: they are parsed with zod, carry ids only, and never carry auth.
- Authorization stays on the backend (RLS, route guards). The app never decides who can see what.
- Permissions (mic, camera, contacts, notifications) are asked in context, with a clear reason string.
- Logs never contain phone numbers, tokens or message text. Crash reporting scrubs PII.
- Supply chain: exact pinned versions, `pnpm audit` and gitleaks secret scan in CI, and no new dependency without a reason in the PR.
- Before release: `/security-review` on the diff and `/security-audit` on the app.

## 4. Testing

| Layer | Tool | What |
|---|---|---|
| `core` | Vitest + MSW | endpoints, schemas, query hooks, session refresh |
| `features/*/model` | Jest | pure logic: phone rules, call state machine, message status |
| `features/*` screens/components | Jest + RN Testing Library | every state: loading, empty, error, success, disabled |
| `platform/*` | Jest with fakes | CallKit answer/decline → join/leave, push token flow |
| End to end | Maestro on the iOS simulator (CI, macOS) | sign-in, chat + translation, search, call start/answer |
| Real device | checklist | app open / background / killed / locked ringing |

- Every source file has a colocated test (enforced). Bug fix = failing test first. Tests are never skipped or weakened.
- Coverage gate: 80% lines on `core` and `features/*/model`.

## 5. Code quality
- TypeScript `strict` + `noUncheckedIndexedAccess`; no `any`, `@ts-ignore` or `eslint-disable`.
- ESLint with 0 warnings (react-hooks, boundaries, no raw colours, no inline magic numbers in styles), Prettier, and knip for dead code and unused deps.
- Limits: files ≤ 300 lines, functions ≤ 50 lines, components do one thing.
- Naming: kebab-case files, PascalCase components/types, camelCase functions, `use-*` hooks.
- Errors: one error type from `core/api`, shown by shared `ScreenError` / toast components; no silent catches.

## 6. UI
- `ui/theme/tokens.ts` is the single source for colour, spacing (4-pt grid), type scale, radius and motion, with light and dark variants.
- Features build only from `ui/primitives`. Lint bans hex colours and raw font sizes outside `ui/theme`.
- iOS HIG: 44-pt touch targets, safe areas, Dynamic Type, VoiceOver labels, native navigation and sheets, haptics on key actions.
- Every screen ships its loading, empty, error and offline states.
- Simulator screenshot review on iPhone SE and Pro Max, light and dark, before a milestone is done.
- `DESIGN.md` records the tokens and components; the design-guardian checks against it.

## 7. How the whole project stays consistent
1. **Written rules:** `apps/mobile/CLAUDE.md` (short rules), `ARCHITECTURE.md`, `DESIGN.md`, and an ADR for every decision.
2. **Machine gates:** `pnpm verify` = architecture check + lint + format + typecheck + tests + coverage + knip + build. Lefthook runs it on pre-commit and pre-push.
3. **CI:** the same `verify` plus Maestro and the secret scan on every PR. Branch protection means nothing merges red.
4. **Scaffolding:** `pnpm --filter @samesay/mobile new:feature <name>` creates the feature folder with screens/components/hooks/model, test files and `index.ts`. Feature folders are never made by hand.
5. **Reviews per milestone:** `/code-review`, plus the architecture, design and security guardians, plus a simulator screenshot check.
6. **PR template checklist:** tests added, states covered, no new deps without a reason, screenshots attached.
