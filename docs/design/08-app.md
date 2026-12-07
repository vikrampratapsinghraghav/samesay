# Design 08: The new Samesay app (web + iPhone + Android)

Status: **for review**. It replaces `voice-bridge` once it ships, keeping the same app id (`com.vikrampratap.voicebridge`), so certificates, the push key, TestFlight and Firebase are all reused.

## Stack

| Part | Choice | Why |
|---|---|---|
| Screens | React + TypeScript + Vite | Typed, testable, shares zod schemas with the backend |
| Phone shell | Capacitor 8 (iOS + Android) | Same as today, so the same app id and store records |
| Calls on iPhone | Native Swift (CallKit + PushKit + LiveKit Swift SDK), behind one `NativeCall` plugin | Locked-phone ringing, background calls, Bluetooth |
| Calls in a browser | LiveKit JS SDK | Same API as the phones |
| Data | Supabase (sign-in, chats, live updates) + our backend (calls, translation) | What we just built |

## Folders (new workspace package `app/`)

```
app/
  src/
    screens/     sign-in, chats, chat, calls, you
    calls/       call screen (web), NativeCall bridge, call state from Realtime
    api/         typed client for every endpoint in docs/api/API.md, mocks for 🔜 ones, Realtime, React Query hooks
    lib/         supabase client
    design/      Warm chat foundations: tokens.css, fonts.css, base.css, icon.tsx
    components/
      ui/        UI components (name.tsx + name.module.css + name.test.tsx), tokens only
  ios/           Capacitor iOS project + Samesay/Calls/*.swift (CallKit, PushKit, LiveKit)
  android/       Capacitor Android project (native calls come in step 6)
```

## Networking

```
Screen ──► hook (api/hooks/<area>.ts)      cache, loading, retry (TanStack Query)
             │
             ▼
           Api (api/endpoints.ts)           one typed function per endpoint
             │            ╲
             ▼             ╲► MockBackend   same functions, for mock mode and tests
           Http (api/http.ts)               the only fetch: token, refresh on 401,
             │                              timeout, contract check, one ApiError
             ▼
           Backend

Supabase Realtime ──► LiveEvents (api/live-events.ts) ──► hooks update the cache
```

- Screens only call hooks. They never use `fetch`, Supabase, or `api`/`live` from `useServices`.
- Only `api/http.ts` calls `fetch`; only `api/` talks to Supabase.
- Every shape comes from `@samesay/contracts`; every failure is one `ApiError` whose message is safe to show.
- `src/network-rules.test.ts` fails if a screen breaks these rules.

## Design

The look is **Warm chat**: `docs/design/warm-chat/` (`SPEC.md` is the source of truth). Colours, sizes, fonts and shadows live only in `app/src/design/tokens.css`; components and screens use `var(--token)`. A dev-only `/design` page shows every component in light and dark.

## Build order

1. **Shell:** Vite + React + Capacitor with the same app id. Sign-in by phone on `samesay-dev` (guest sign-in is off for now; Supabase anonymous sign-ins stay disabled).
2. **Chats:** list, one chat, send and receive translated messages. Calls need someone to call.
3. **Calls in the app:** call button, ringing screen, call screen with captions, call history. Works in the browser first.
4. **iPhone native calls:** the Swift call layer: CallKit for the whole call, VoIP push, stop on answer.
5. **Android native calls** (step 6 of the calling plan).

Each step ends with tests and a check at 375 px, in light and dark.

## Decisions for you

1. **React + Vite + TypeScript** for the screens. The alternative is plain HTML/JS like the old app.
2. **New accounts on `samesay-dev`.** Nobody uses the old app, so nothing is moved over.
