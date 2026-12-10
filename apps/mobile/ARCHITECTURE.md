# Samesay mobile: architecture

Rules live in `architecture.mjs` (single source); `eslint.config.mjs` and `scripts/check-architecture.mjs` read it. Change a rule there and here in the same commit.

```
app/ (routes)  →  src/features/*  →  src/ui , src/platform , src/app-shell , src/config  →  @samesay/core  →  @samesay/contracts
```

## Folders

| Folder                 | What lives there                                                                                                                                                      | May import                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `app/`                 | Expo Router routes. Each renders one feature screen. `_layout.tsx` mounts the shell.                                                                                  | features (index only), app-shell, ui |
| `src/features/<name>/` | `screens/`, `components/`, `hooks/`, `model/` (pure logic), `index.ts` (public API). Made with `new:feature`.                                                         | ui, platform, app-shell, config      |
| `src/app-shell/`       | Services (live or mock), providers, session gate, root navigator, error boundary, logger, test helpers.                                                               | ui, platform, config                 |
| `src/platform/`        | Native adapters behind interfaces (`Ports`) with fakes: secure store, device id, haptics, network, Supabase client; CallKit, VoIP push, notifications, audio from M5. | config                               |
| `src/ui/`              | Design system: `theme/` tokens and `primitives/`. Knows nothing about features or the API.                                                                            | nothing                              |
| `src/config/env.ts`    | zod-checked public settings (`EXPO_PUBLIC_*`), fails fast.                                                                                                            | nothing                              |
| `plugins/`             | Expo config plugins: background modes, the PushKit/CallKit glue (`ios/SamesayPushKit.m`).                                                                             | n/a                                  |
| `packages/core`        | API client, endpoints, sign-in, live events, query hooks, helpers, mock backend. No React Native.                                                                     | contracts                            |

## How the app starts

```
_layout → AppRoot (services + ports, once) → AppProviders → RootNavigator
   gate: loading → splash │ signed-out → (auth) │ onboarding → (onboarding) │ ready → (main)
```

- `createAppServices(env)`: live = Supabase (tokens in Keychain) + backend API; mock = in-memory `MockBackend` (no `EXPO_PUBLIC_API_URL`).
- `useGate()` reads the session (`auth.onChange`) and `GET /api/me`; a placeholder name/username means onboarding. Signing out clears the query cache.
- `Stack.Protected` guards mean screens you may not see do not exist.

## Enforcement

| Gate                 | Checks                                                                                                                                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check:architecture` | kebab-case names (Expo Router names in `app/`), colocated tests, ≤ 300 lines, routes ≤ 25 lines and index-only feature imports, no cross-feature imports, raw colours only in `ui/theme`, no bypass comments, standard feature folders. Its own tests: `scripts/*.test.mjs`. |
| ESLint               | `strictTypeChecked`, react-hooks, `eslint-plugin-boundaries` layer rules from `ALLOWED`, native imports only in `src/platform`, functions ≤ 50 lines, no inline config.                                                                                                      |
| Jest                 | every test file; 80% line coverage over `src`.                                                                                                                                                                                                                               |
| CI                   | root `pnpm verify` on every PR (`.github/workflows/ci.yml`); Maestro flows on the iOS simulator (`mobile-ci.yml`, M8).                                                                                                                                                       |

## Testing

- `@samesay/core`: Vitest (jsdom) against the mock backend.
- Mobile: Jest (`jest-expo/ios`) + React Native Testing Library 14 (async `render`; prefer `getByRole` and `userEvent`).
- `renderApp(ui, { services, ports })` (`src/app-shell/testing.tsx`) renders inside every provider with fresh mock services; `createTestServices({ newAccount })` starts a brand-new account.
- Navigation: `renderRouter` from `expo-router/testing-library`.
- End to end: Maestro flows in `e2e/` on the simulator; real-device ringing is a manual checklist.

## Security

- Session tokens only in the Keychain (`expo-secure-store`, after first unlock, this device only).
- No secrets in the app; only the API URL and the Supabase publishable key.
- Every response is parsed with zod in core; pushes and links are untrusted and carry ids only.
- HTTPS only (ATS on). LiveKit tokens come from the backend per call.
