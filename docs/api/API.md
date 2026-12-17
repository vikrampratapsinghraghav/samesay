# Samesay API: the contract between the backend and the app

One file both sides build against. **✅ live** endpoints exist on `main` with tests. **🔜 planned** ones are being built in the backend now: their shapes here are the target, so the app can build against them (with a mock) in parallel. When a planned endpoint ships, its status flips to ✅ and its shape moves into `@samesay/contracts` (Me, voice, features, report and call history included). A shape change is made here first, in the same PR.

Shared zod schemas live in `packages/contracts/src/index.ts` (`@samesay/contracts`). Parse every response with them; never copy a shape into the app.

## Basics

| | |
|---|---|
| Base URL | `VITE_API_URL`; locally `http://localhost:3000` (`pnpm --filter @samesay/backend dev`) |
| Sign-in | Supabase Auth in the app (phone code or guest) on `samesay-dev`. Every `/api/*` call except health sends `Authorization: Bearer <supabase access token>` |
| Body | JSON, `content-type: application/json`, at most 64 KB. Unknown fields are refused (400) |
| Dates | ISO 8601 strings with offset, e.g. `2026-12-02T09:30:00.000Z` |
| Ids | UUIDs. `clientId` values are UUIDs the app makes (`crypto.randomUUID()`) |
| CORS | The backend lists allowed origins in `ALLOWED_ORIGINS`: add `http://localhost:5173` for Vite, `capacitor://localhost` (iPhone), `https://localhost` (Android) |
| Rate limit | 120 requests a minute per person, 30 for guests → 429 |

### Errors

Every error has one shape (`errors/envelope.ts`):

```json
{ "error": { "code": "NOT_FOUND", "message": "Chat not found", "requestId": "…", "details": [{ "path": "text", "message": "can't be empty" }] } }
```

| Status | `code` | Meaning for the app |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Fix the input; `details` says which field |
| 401 | `UNAUTHORIZED` | Token missing or expired: refresh the Supabase session, retry once, else sign in |
| 403 | `FORBIDDEN` | Not allowed (e.g. calling someone you don't chat with) |
| 404 | `NOT_FOUND` | Doesn't exist, **or you're not in it** (strangers always get 404) |
| 409 | `CONFLICT` | Changed meanwhile (e.g. answered on another phone): refetch |
| 410 | `GONE` | Finished for good (call ended) |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 64 KB |
| 429 | `RATE_LIMITED` | Slow down; show `message` |
| 503 | `SERVICE_UNAVAILABLE` | Outage or feature switched off: retry later |
| 500 | `INTERNAL` | Bug; show "Something went wrong" + `requestId` |

`message` is always safe to show to people.

---

## Health

| | Endpoint | Returns |
|---|---|---|
| ✅ | `GET /api/health` | `{ "status": "ok" }` (no sign-in) |
| ✅ | `GET /api/ready` | 200 when the database answers, else 503 (no sign-in) |

## Me (account) — group A

| | Endpoint | Body | Returns |
|---|---|---|---|
| ✅ | `GET /api/me` | | `{ me: Me }` |
| ✅ | `PATCH /api/me` | `{ name?: string (1–40), lang?: "en" \| "uz" \| "ru" }` | `{ me: Me }` |
| ✅ | `GET /api/usernames/:username` | | `{ available: boolean }` (lowercase `[a-z0-9_]{3,30}`) |
| ✅ | `PUT /api/me/username` | `{ username }` | `{ me: Me }`; 409 taken; 429 changed in the last 30 days |
| ✅ | `GET /api/me/voice` | | `{ voice: { status: "processing" \| "ready" \| "failed", createdAt } \| null }` (`myVoiceSchema`). Still processing after 10 min reads as `failed` |
| ✅ | `POST /api/me/voice` | `multipart/form-data`: `audio` (m4a/webm/wav, 30 s–3 min, 1 KB–10 MB), `consent: "true"` | 202 `{ voice }` (processing; poll `GET`); replaces an earlier voice once ready. 400 bad form, 403 guests, 413 over 10 MB, 429 after 3 tries a day, 503 switched off or **no provider yet** ("Voice cloning isn't available yet") |
| ✅ | `DELETE /api/me/voice` | | 204; calls fall back to the standard voice at once |
| ✅ | `DELETE /api/me` | `{ confirm: "DELETE" }` | 204 (400 without the exact confirm); deletes the messages you sent, push tokens, cloned voice and your sign-in; your profile becomes "Deleted account" in the other person's chats and calls. Then sign out |

`Me` is `meSchema` and the availability answer is `usernameAvailabilitySchema` (`@samesay/contracts`); `lang` values are `appLanguageSchema`. `translation.callSecondsLeft` counts today (UTC); `chatCharactersLeft` counts the current 24-hour window that starts with your first translated message. Neither goes below 0.

- `PUT /api/me/username`: 400 for a bad shape or a name that looks like a placeholder (`u` + hex); 409 `CONFLICT` "That username is taken"; 429 `RATE_LIMITED` within 30 days of the last change (`usernameChangeableAt` says when). The same name again is a no-op 200.
- `GET /api/usernames/:username`: a badly shaped name is `{ available: false }`; your own name is `true`.

New accounts get a placeholder username (`u` + 29 hex characters). The app asks for a real one on first run (`GET /api/usernames/:u` while typing, then `PUT /api/me/username`).

A guest who signs in with a phone number keeps the same user id (Supabase `linkIdentity`), so chats carry over. No API call needed.

## People

| | Endpoint | Returns |
|---|---|---|
| ✅ | `GET /api/people/search?q=` | `{ people: PublicPerson[] }`: at most 10 people whose name (any word) or username starts with `q`. 3–40 characters with at least one letter, else 400 (never a phone number). Leaves out you, blocked people (either way), deleted, guest and placeholder accounts. 120 searches an hour (429); guests can't search. Without `q` it is `GET /api/people/search`, the person named "search" |
| ✅ | `GET /api/people/:username` | `{ person: PublicPerson }`; 404 unknown |

`PublicPerson = { id, name, username, lang, lastSeenAt }` (`publicPersonSchema`). ✅ `lastSeenAt` (iso or null) moves forward on any signed-in request, at most once a minute.

## Chats

| | Endpoint | Body / query | Returns |
|---|---|---|---|
| ✅ | `POST /api/conversations` | `{ username }` | `{ conversationId, other: PublicPerson }`; opens or returns the one chat with that person; 400 yourself |
| ✅ | `GET /api/conversations` | | `{ conversations: PublicConversation[] }`, newest activity first |
| ✅ | `GET /api/conversations/:id/messages` | `?before=<iso>` or `?after=<iso>`, `&limit=1..100` (50) | `{ items: TimelineItem[] }`: newest first for `before`/none; **oldest first for `after`** (catch-up) |
| ✅ | `POST /api/conversations/:id/messages` | `{ text (1–2000, not blank), clientId }` | 201 `{ message: PublicMessage }`; **200** for a resend with the same `clientId` (same message back) |
| ✅ | `POST /api/conversations/:id/delivered` | `{ upTo: iso }` | 204; ✓✓ for the sender |
| ✅ | `POST /api/conversations/:id/read` | `{ upTo: iso }` | 204; read ticks, clears unread |
| ✅ | `POST /api/conversations/:id/messages/:messageId/retry` | | `{ message }`; translates a `failed` message again (sender only, else 404). `done`/`none` come back as they are; 409 while it is still translating |

Shapes (`@samesay/contracts`): `publicMessageSchema`, `publicConversationSchema`, `timelineItemSchema` (`{ kind: "message", message } | { kind: "call", call }`).

`PublicConversation` also carries (✅):
- `lastCall.callerId`: incoming or outgoing.
- `otherDeliveredAt`, `otherReadAt` (iso or null): the other person's ticks when the chat opens. Realtime on `conversation_members` keeps them current after that.

- `translationStatus`: `pending` (translating), `done` (show `translation` big, `body` small), `failed` (show `body`, offer "Try again"), `none` (same language).
- The send request waits for the translation (usually 1–3 s, at most ~20 s). Show the message at once from local state with a clock icon, then replace it with the reply.
- Offline: queue sends with their `clientId` and send them on reconnect; a repeat is never doubled.
- Ticks: sent = saved; delivered = the other person's delivered mark ≥ `createdAt`; read = their read mark ≥ `createdAt`. Start from `otherDeliveredAt` / `otherReadAt` in the chat list, then follow Realtime on `conversation_members` (`last_delivered_at`, `last_read_at`).
- ✅ Sending to someone who blocked you, or whom you blocked: 403 `FORBIDDEN` "You can't message this person".
- ✅ Spam limit: 429 "You're sending messages too fast. Wait a moment" past 30 messages a minute from you in one chat.

## Calls

| | Endpoint | Body | Returns |
|---|---|---|---|
| ✅ | `POST /api/calls` | `{ conversationId, type: "audio" \| "video" }` | 201 `{ call }` ringing; 200 `{ call }` when it joined the call already ringing between you, or a `busy` record; 403 not your chat; 429 more than 5 rings an hour to them |
| ✅ | `GET /api/calls` | `?before=<iso>&limit=1..100` (50) | `{ items: { call: PublicCall, other: PublicPerson }[] }`, your calls in every chat, newest first: the Calls tab. Incoming = `call.calleeId` is you. `other` is `PublicPerson` |
| ✅ | `GET /api/calls/:id` | | `{ call }` (an overdue ring comes back `missed`) |
| ✅ | `POST /api/calls/:id/answer` | `{ device }` | `{ call }`; 409 answered elsewhere, 410 ended |
| ✅ | `POST /api/calls/:id/decline` | `{ device? }` | `{ call }`; the declining phone gets no stop push |
| ✅ | `POST /api/calls/:id/cancel` | | `{ call }` (caller, while ringing) |
| ✅ | `POST /api/calls/:id/end` | | `{ call }` |
| ✅ | `POST /api/calls/:id/join` | | `{ token, url }`: LiveKit token (10 min, identity = your user id). Caller can join while ringing; callee after answering |

`call` is `publicCallSchema`. States: `ringing → accepted → ended`, or `declined | busy | missed | cancelled`. `device` is the install id (`[A-Za-z0-9._-]{1,64}`) so the other phones stop ringing.

**In the call (LiveKit):**
- Publish microphone (and camera for video). Nothing else is allowed.
- Subscribe to the other person, and to the translator's track named `translation:<your user id>` only. Mute the other person's own audio while that track plays.
- Data topic `captions`: one `Caption` (`captionSchema`) per sentence.
- Data topic `translation-status`: `{ state: "limit-reached" }` when today's translation time runs out. The call carries on untranslated.
- Accept those topics and the translation track only from the translator: the participant whose `kind` is `AGENT`.

## Devices (push)

| | Endpoint | Body | Returns |
|---|---|---|---|
| ✅ | `POST /api/devices` | `{ token, deviceId, platform: "ios" \| "android", environment: "sandbox" \| "production", purpose?: "calls" \| "messages" }` | 204 |
| ✅ | `DELETE /api/devices` | `{ token }` | 204 (on sign-out) |

- iPhone: register twice after sign-in: the PushKit VoIP token with `purpose: "calls"`, the normal APNs token with `purpose: "messages"`. Debug builds use `sandbox`.
- Android: register the FCM token once (`purpose` ignored).
- 409 when that token belongs to another account on another install.

**Push payloads the app receives:**

| Event | Where | Payload |
|---|---|---|
| ✅ `ring` | iPhone VoIP / Android data | `{ event: "ring", callId, code, type, callerName }` → show the incoming call |
| ✅ `stop` | same | `{ event: "stop", callId, code, type, callerName }` → stop ringing (answered elsewhere, cancelled, missed) |
| ✅ `message` | iPhone alert / Android notification | title = sender name, body = message in your language (≤ 200 chars), data `{ event: "message", conversationId, messageId }`; grouped per chat. Hide it while that chat is open |
| ✅ `missed-call` | same as `message` | title = caller's name, body "Missed call" in your language, grouped per chat; data `{ event: "missed-call", callId, conversationId }`. Only for a call that rang out unanswered. |

## Live updates (Supabase Realtime)

Use the app's Supabase client with the signed-in session. Row-level security filters everything: you only receive rows you're allowed to read.

| Channel | What | Use |
|---|---|---|
| ✅ `postgres_changes` on `public.calls` | inserts/updates of your calls | ringing screen on web/open app, call state changes |
| ✅ `postgres_changes` on `public.messages`, filter `conversation_id=eq.<id>` | new messages and translations | chat screen; then `POST /delivered` |
| ✅ `postgres_changes` on `public.conversation_members` | `last_delivered_at`, `last_read_at` | ticks |
| ✅ broadcast `typing:<conversationId>` (`typingChannel()`) | `{ userId }` while typing; never stored | "typing…" |
| ✅ presence `online` (`PRESENCE_CHANNEL`), key = your user id | who is online now (app-only; the backend stores nothing) | green dot; `lastSeenAt` from the API otherwise |

Realtime rows use database column names (`conversation_id`, `translation_status`…). After a reconnect, fill the gap with `GET /messages?after=<newest createdAt you have>`.

## Safety — group B

| | Endpoint | Body | Returns |
|---|---|---|---|
| ✅ | `GET /api/blocks` | | `{ people: PublicPerson[] }` (`blockedPeopleSchema`), newest first |
| ✅ | `POST /api/blocks` | `{ userId }` | 204 (again: 204, nothing changes). Neither of you can message, call or open a new chat with the other. 400 yourself, 404 unknown |
| ✅ | `DELETE /api/blocks/:userId` | | 204 (also when there was no block) |
| ✅ | `POST /api/reports` | `{ userId, messageId?, reason: "spam" \| "abuse" \| "impersonation" \| "other", note?: string (≤ 500) }` | 201 `{ reportId }` (`reportFiledSchema`); 400 yourself, 404 unknown person or a message that isn't theirs in your chat, 429 past 20 a day |

A blocked person gets the same answers as a stranger where possible (404 finding you or opening a new chat), 403 "You can't message this person" when sending into an existing chat, and 403 "You can't call this person" when calling. The same goes for a deleted account. See `docs/design/11-safety.md`.

## Feature switches — group D

| | Endpoint | Returns |
|---|---|---|
| ✅ | `GET /api/features` | `{ calls: boolean, translation: boolean, voiceCloning: boolean }` (`featuresSchema`). Hide what's off. A switched-off feature answers 503 ("Calls are switched off for now. Try again later"). A flip reaches every server within 15 s |

When `translation` is off, messages still send but arrive with `translationStatus: "failed"` and retry answers 503; calls connect without the translator.

### Admin (not for the app)

Only people in the `admins` table; anyone else, signed in or not, gets 404. Every request is written to the audit log first.

| | Endpoint | Body | Returns |
|---|---|---|---|
| ✅ | `PUT /api/admin/features/:name` (`calls`, `translation`, `voiceCloning`) | `{ enabled: boolean }` | `Features` |
| ✅ | `GET /api/admin/usage?days=7` (1–90) | | `{ days: [{ day, newPeople, activePeople, messages, translatedMessages, calls, answeredCalls, callMinutes, translatedCallMinutes }] }` (`adminUsageSchema`) |
| ✅ | `GET /api/admin/audit?limit=50` (1–200) | | `{ entries: [{ id, adminId, action, target, details, createdAt }] }` (`adminAuditSchema`), newest first |

## OpenAPI

`docs/api/openapi.json` (OpenAPI 3.1) describes every ✅ endpoint, generated from `@samesay/contracts`. After changing a shape, run `pnpm --filter @samesay/contracts openapi`; a test fails while the file is out of date. To browse it in Swagger UI, serve the folder (`pnpm dlx serve docs/api`) and open `/swagger.html`.

## Building the app against this in parallel

1. Write one typed client in `app/src/api/` that parses every response with `@samesay/contracts` and turns error envelopes into one `ApiError { status, code, message, requestId }`.
2. For 🔜 endpoints, put a mock behind the same function signatures (shapes from this file), switchable per endpoint. Swap each to the real call when its status flips to ✅.
3. The live endpoints need the backend running with `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set. Until then, the app runs on mocks.
