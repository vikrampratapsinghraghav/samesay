# Design 00: The whole calling system

Status: **for review**. Once approved, everything below is built in the order at the end. Designs 01 (base) and 02 (call API) are the first two parts and stay as written.

## 1. Pieces

| Piece | Runs on | Job |
|---|---|---|
| Backend (Hono) | Vercel | sign-in check, call API, ringing, LiveKit tokens, missed-call sweep, starts the translator |
| Database (Supabase `samesay-dev`, later `samesay-prod`) | Supabase | one row per call; live updates to every device (Realtime) |
| LiveKit Cloud | LiveKit | carries voice and video between the two people |
| Translator (LiveKit agent) | LiveKit Cloud agents | joins each call; speech → text → translation → voice, plus captions |
| iPhone app | native call layer + web chat | CallKit for the whole call, PushKit ringing, LiveKit Swift SDK |
| Android app | native call layer + web chat | Android call system (ConnectionService), FCM ringing, LiveKit Android SDK |
| Web (browsers) | browser | rings inside the page while it's open; LiveKit in the browser |

## 2. One call, start to end

1. **Start.** The caller taps Call → `POST /api/calls`. The server runs `start_call()`, which either rings, joins a call that's already ringing between the two, or records busy.
2. **Ring.** The server sends a ring to every callee device: Apple VoIP push (iPhone), FCM high-priority (Android), Realtime (open apps and browsers). Phones show the system call screen, even when locked.
3. **Answer.** `POST /answer` is saved only if the call is still ringing. The server then sends **stop** to the callee's other devices, and every device sees "accepted" through Realtime.
4. **Join.** Both people call `POST /join` and get a LiveKit token for this call only. The server starts the translator in the same room.
5. **Talk.** Voice and video go through LiveKit. The translator publishes each person's translated voice and captions to the other person.
6. **End.** `POST /end` saves the seconds. The other side sees "ended" through Realtime and the call closes everywhere. The chat shows "Audio call, 2 min" from the calls row.
7. **Didn't happen.**
   - Declined or cancelled → saved straight away, and ringing stops everywhere.
   - No answer in 45 s, or answered but nobody joined in 30 s → the sweep (every minute) marks it missed and stops ringing.

## 3. Ringing (Design 03)

- `POST /api/devices` registers a phone's push token. Signing out removes it. Tokens Apple or Google reject are dropped.
- Push payload: `{ event: "ring" | "stop", callId, code, type, callerName }`. "ring" expires when the ring time is up.
- **Phones never ring twice or late.** Each phone remembers calls it already finished for 2 minutes. A late "ring" for one of them is reported to iOS and ended at once, never shown.

## 4. iPhone (Design 04)

- **CallKit stays on for the whole call:**
  - the green call bar, the lock screen and the Recents-style controls all work;
  - so do Bluetooth, AirPods, speaker and the mute button.
- **Calls start through CallKit too** (`CXStartCallAction`), so the caller's side is native as well.
- **LiveKit Swift SDK** carries voice and video. Audio runs only while CallKit says the audio session is active.
- **Native call screen (SwiftUI):** name, timer, mute, speaker, camera on/off, flip, end, captions. You can minimise it and keep using the chat.
- **Interruptions:**
  - a normal phone call puts ours on hold;
  - losing the network shows "Reconnecting…" and LiveKit resumes the call;
  - after 30 s with no connection, the call ends.
- **Permissions:** the mic prompt comes before the first call, the camera prompt before the first video call. If either is denied, the screen links to Settings.
- **The chat stays web.** A small plugin, `NativeCall` (start, events), connects the chat to the native call layer.

## 5. Android (Design 05)

- **Android's own call system** (self-managed `ConnectionService`): a full-screen incoming call over the lock screen, and a foreground service while in a call.
- **The rest matches iPhone:** FCM ringing, the LiveKit Android SDK, the same `NativeCall` plugin and the same native call screen features.

## 6. Translation (Design 06)

- **One translator joins each accepted call**, and only if the two people speak different languages.
- **For each person:** their microphone → speech to text in their language (ElevenLabs real-time) → translation (Claude, with the last few lines as context) → their cloned voice, or a standard one if they haven't recorded theirs (ElevenLabs).
- **The translated voice is a separate track** that only the other person hears. Their real voice plays quietly underneath.
- **Captions** (the translation, with the original under it) go to both screens.
- **Costs** are counted per call minute against usage limits. Guests get a smaller budget. If a limit is reached, the call continues untranslated with a note on screen.

## 7. Web (Design 07)

- Browsers ring inside the open page (from Realtime), join with the LiveKit JS SDK, and show the translator's captions.
- Call links for guests (`vb-` rooms) are left out for now. They're added later as their own small piece.

## 8. Safety and limits

- Every endpoint needs sign-in. Only the two people can see a call or join it, and only after it's accepted.
- The server is the only writer of calls. Rings are limited per person per chat (5 an hour), and only people who chat can call each other.
- LiveKit tokens last 2 h and cover one room. Secrets live only in Vercel settings and local `.env`.

## 9. Testing

| Level | What |
|---|---|
| Unit | call rules, sign-in check, store, each feature |
| API | every endpoint's success, refusal and error answers |
| Real database | start, merge, busy, first answer wins, RLS, against `samesay-dev` |
| Web end-to-end | two browsers: answer, decline, busy, missed, video, mute, captions, network drop |
| Phones | the two-iPhone and two-Android checklists, including lock screen, background, Bluetooth and bad network |

## 10. Build order

1. Call API + LiveKit tokens + sweep (Design 02)
2. Ringing: device tokens, Apple push, FCM, stop on answer (Design 03)
3. iPhone native call layer (Design 04)
4. Translator agent (Design 06)
5. Web calling (Design 07)
6. Android native call layer (Design 05)
7. Rollout: a switch per account, "update to call" for old builds, call quality logs

## Decisions for you

1. Two new error codes, 409 `CONFLICT` and 410 `GONE`.
2. The translator runs on LiveKit Cloud agents.
3. Android comes after iPhone and the web.
4. Call history in the chat comes from the `calls` table, so there are no extra chat messages for calls.
5. Guest call links come later.
