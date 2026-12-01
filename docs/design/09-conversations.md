# Design 09: Conversations and messages

Status: **for review**. This adds chats to the backend: find someone, start a chat, send translated messages, read receipts. Calls already live in conversations, so a chat shows both messages and calls.

## Data (new migration)

| Table | Holds | Read by (RLS) | Written by |
|---|---|---|---|
| `messages` | id, conversation, sender, text, its language, translation, translation language, translation status (`pending`, `done`, `failed`, `none`), `client_id` (so a resend never doubles), created_at | members of the conversation | server only |
| `conversation_members` (+ column) | `last_read_at` | members | server only |

- One chat per pair of people: `open_conversation(a, b)` locks both people, so two "start chat" taps can never create two chats.
- Realtime is on for `messages`, so the other phone sees a message and its translation as soon as they're saved.

## API (sign-in and rate limit on every route)

| Endpoint | Does |
|---|---|
| `GET /api/people/:username` | Finds one person by exact username: name, username, language. There's no listing or search, so nobody can harvest users |
| `POST /api/conversations` `{ username }` | Opens the chat with that person, or returns the existing one |
| `GET /api/conversations` | Your chats, newest first: the other person, the last message or call, and the unread count |
| `GET /api/conversations/:id/messages?before=&limit=` | Messages and calls in one timeline, 50 at a time, older pages with `before` |
| `POST /api/conversations/:id/messages` `{ text, clientId }` | Saves the message (max 2,000 characters), then translates it into the other person's language |
| `POST /api/conversations/:id/read` `{ upTo }` | Marks messages as read up to then; the sender sees the read ticks |

Someone who isn't in the chat gets 404 everywhere, the same as for calls.

## Sending a message

1. Saved straight away with status `pending`. It appears on both phones at once.
2. If the other person speaks another language, the server translates it with Claude, using the chat prompt and the last few messages as context.
3. The translation is saved (`done`). Realtime updates both phones, and the other person reads it in their language with the original underneath.
4. If translation fails, the status becomes `failed`. The message still arrives, untranslated, and the app can offer "Try again".

## Limits and safety

- Messages are capped at 2,000 characters.
- The per-person request limit applies, and translation spends a daily character budget (guests get less). When it's used up, messages still send, untranslated.
- Text is stored as written. It's never shown as HTML, and apps render it as plain text.
- Shared shapes (`PublicMessage`, `PublicConversation`) go into `@samesay/contracts`, so the app parses exactly what the API returns.

## Tests

- Unit tests for each feature.
- API tests for every endpoint, including 404 for strangers, the 2,000-character limit, and a resend with the same `clientId`.
- pgTAP tests for `open_conversation`, the RLS on `messages`, and the read state.

## Decision for you

1. **Writes go through the API, and live updates come through Supabase Realtime** (the same as calls). Recommended: the server owns translation and limits, and apps get instant updates.
