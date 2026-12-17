# Samesay native mobile app: full build plan (one session)

Goal: replace the Capacitor app with a clean **React Native + Expo** app with full feature parity and calls that ring like WhatsApp. It ships to the same App Store listing as version 2.0.0.

## Fixed inputs (do not change)
- Bundle id `com.vikrampratap.voicebridge`, Apple team `6SS66MSQXJ`, ASC app id `6831985322`, ASC API key secrets (`ASC_KEY_ID`, `ASC_KEY_P8`, `ASC_ISSUER_ID`).
- Backend API (Vercel `samesay-backend`), Supabase `samesay-dev`, LiveKit, translator. Backend changes only where a feature needs them.
- Git identity: Vikram Pratap Singh <svikrampratap98@gmail.com>. Branch `feat/mobile-rn` from `feat/call-media`.

## Stack
Expo (latest SDK, dev builds, `expo prebuild`), React Native, TypeScript, Expo Router, TanStack Query, zod, `@livekit/react-native`, CallKeep (CallKit/ConnectionService), PushKit VoIP push, expo-notifications, expo-haptics, expo-av/expo-audio for voice notes, Jest + React Native Testing Library, Maestro.

## Layout
```
apps/mobile/        Expo app: app/ (routes), features/{auth,chat,people,calls,settings}, ui/, native/
packages/core/      API client, endpoints, query hooks, auth/session, zod schemas, helpers
packages/contracts/ unchanged
app/                old Capacitor app, untouched until 2.0 ships; then shrinks to web landing/invite
```
Rules: screens use hooks from `packages/core`, never raw fetch; one folder per feature; every feature file has a test; no web fallbacks.

## Milestones (each ends green on `pnpm verify` + a commit)

### M1: Foundation
- Expo app config (bundle id, team, name, icon, splash, version 2.0.0, build 2001+), Expo Router, design tokens (colours, type, spacing) as RN theme, light/dark.
- `packages/core` extracted from `app/src/api` + `app/src/lib` (old app re-imports it; still green).
- CI: `mobile-testflight.yml` (macos-15, Xcode 26, prebuild → archive → upload; triggered by `mobile-testflight-*` tag).

### M2: Sign-in and profile
- Welcome, phone entry (country picker), 6-digit code (one field, auto-fill from SMS), profile step (name + username, taken check), language setup + voice sample recording, resume session on launch, sign out.

### M3: Chat
- Chats list (unread, last message, realtime), chat thread (original + translation, sending/failed states, retry), voice messages, attachments, typing/read state if backend has them, pull to refresh, offline banner.
- Message push (APNs via expo-notifications): tap opens the chat.

### M4: Finding people
- New chat: live search as you type (names/usernames, 3+ letters, max 10, never phones), exact phone lookup, invite share sheet. Backend: `GET /api/people/search` if missing (rate limited, blocked users hidden, tests).
- Block/report/safety sheets.

### M5: Calls
- Audio and video calls via LiveKit RN: start, outgoing ringing, in-call (mute, speaker/earpiece/Bluetooth, camera flip, video on/off, live captions, translate toggle), end, call history tab.
- **Ringing when the app is closed or locked:** PushKit VoIP token registration → backend VoIP push (existing push-ringer) → CallKit incoming screen → answer/decline from the lock screen joins/ends the LiveKit room. Background modes `voip`, `audio`; push entitlement.
- Missed call notification; callee busy/declined/timeout states.

### M6: Settings and polish
- Settings (profile, language, voice, blocked people, delete account, privacy/terms links), haptics, keyboard avoidance, safe areas, Dynamic Type, VoiceOver labels, empty/error/loading states on every screen.

### M7: Android
- FCM push, full-screen incoming-call notification (ConnectionService), adaptive icon, Android build in CI (internal testing track when the Play account exists).

### M8: Testing and release
- Maestro flows (sign-in, chat + translation, search, call start/answer) on the iOS simulator in CI using the test numbers.
- Real-device checklist on two iPhones (app open / background / killed / locked).
- TestFlight build; after approval, submit 2.0.0.

## Needs from the user (the session pauses and asks)
1. M5: paste APNs values into Vercel (`APNS_KEY`, `APNS_KEY_ID`=PSW7F3H389, `APNS_TEAM_ID`=6SS66MSQXJ, `APNS_TOPIC`) and add the same key as a GitHub secret if CI needs it.
2. M7: create a Firebase project and add `google-services.json` + FCM server key (or skip Android for now).
3. Approve each TestFlight tag push, any backend deploy and any database migration.
4. Test on real phones at M2, M3, M5 and M8.

## Done means
- Every screen of the old app exists natively and works against the live backend.
- A call to a locked iPhone rings with the native call screen and connects with translation.
- `pnpm verify` green, Maestro flows green in CI, TestFlight build installed and checked by the user.
