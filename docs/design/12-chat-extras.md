# Design 12: Chat extras (retry, last seen, missed-call push, spam limit)

Status: **built** (group C). Shapes are in `docs/api/API.md`.

```
POST …/messages/:id/retry ─▶ failed ──(only if still failed)──▶ pending ──▶ Claude ──▶ done | failed
any signed-in request ─────▶ seen(userId) ── once a minute per person ──▶ profiles.last_seen_at
call becomes missed (rang out) ─▶ onFinished ─▶ push "Missed call" to the callee's phones
send message ─▶ take("chat-spam:<chat>:<sender>", 30 / min) ── over ─▶ 429
```

## Retry a failed translation

- `POST /api/conversations/:id/messages/:messageId/retry` → `{ message }`.
- Sender only; anyone else, or a message in another chat, is 404 "Message not found".
- Only a `failed` message is retried: it moves `failed → pending` with a conditional update (first writer wins), then is translated exactly like a new message (same budget, same context). Two taps at once: the loser gets 409.
- `done` or `none`: nothing to do, the message comes back as it is (200). `pending`: 409 "Still translating". A message pending for over 5 minutes (cut short by a crash) is moved to `failed` by the scheduled sweep (`messages.pending_since`).

## Last seen and presence

- `profiles.last_seen_at` moves forward on signed-in requests: at most once a minute per person (an in-memory throttle per server, plus `touch_last_seen()` only writes when the stored time is over a minute old). It never fails or slows a request.
- `PublicPerson` gains `lastSeenAt` (iso or null) everywhere it appears: people lookup, chat list, call history, block list. `my_conversations()` returns `other_last_seen_at`.
- "Online now" is Supabase Realtime presence on the `online` channel, joined by the app; the backend has nothing to do.
- A deleted account's `last_seen_at` is cleared.

## Missed-call push

- When a ringing call becomes `missed` without being answered (rang out), the callee's phones get a normal notification: title = caller's name, body = "Missed call" in the callee's language, data `{ event: "missed-call", callId, conversationId }`, grouped per chat.
- Runs from the existing `onFinished` hook, after the room closes; 4 s cap, never fails the action, logs failures with the call id.

## Spam limit

- At most 30 messages a minute from one sender in one chat; the 31st is 429 "You're sending messages too fast. Wait a moment". Counted with `take_rate_limit` (shared by every server).
