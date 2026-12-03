# Design 11: Safety (block and report)

Status: **building** (group B). Shapes are in `docs/api/API.md`, "Safety".

```
            POST /api/blocks ─▶ block_user() ──▶ blocks (blocker, blocked)
                                                      │
   send message ──insert──▶ messages ──trigger──▶ private.can_contact(a, b) ── no ─▶ BLOCKED
   call ──start_call()──▶ calls ─────trigger──────▶       │                         │
   new chat ──open_conversation()─▶ members ─trigger─▶     │                       403 / 404
                                                            └─ also no when either account is deleted
   POST /api/reports ─▶ file_report() ─▶ reports (server only, for review)
```

## Data

| Table / function | Holds / does | Apps read? |
|---|---|---|
| `blocks` | `blocker_id`, `blocked_id`, `created_at`; one row per pair and direction | No (RLS on, no policy) |
| `reports` | `reporter_id`, `reported_id`, `message_id?`, `reason` (`spam`, `abuse`, `impersonation`, `other`), `note` (≤ 500), `created_at` | No |
| `private.can_contact(a, b)` | false when either blocked the other, or either account is deleted | — |
| triggers on `messages`, `calls`, `conversation_members` | raise `BLOCKED` on insert when `can_contact` is false | — |
| `block_user(p_user, p_other)` | `SELF_BLOCK`, `NO_PROFILE` (unknown or deleted); a repeat changes nothing | — |
| `file_report(...)` | `SELF_REPORT`, `NO_PROFILE`; `NO_MESSAGE` unless the message was sent by the reported person in a chat the reporter is in | — |

The rule lives in SQL (triggers), so no path that writes a message, a call or a chat can skip it.

## API answers

| Case | Answer |
|---|---|
| Find or open a chat with someone who blocked you | 404 "Nobody has that username" (same as a stranger) |
| Send into an existing chat, either side blocked | 403 "You can't message this person" |
| Call, either side blocked | 403 "You can't call this person" |
| Block yourself / report yourself | 400 |
| Block or report an unknown person | 404 |
| Report a message that isn't theirs or isn't in your chat | 404 "Message not found" |
| More than 20 reports a day | 429 |

Logs: "person blocked" / "person unblocked" (ids), "report filed" (report id and reason, never the note).
