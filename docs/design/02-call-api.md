# Design 02: Call API

Status: **for review**. Builds on Design 01 (sign-in check, `calls` table, call store).

## Endpoints (all need sign-in)

| Endpoint | Who | Does | Answers |
|---|---|---|---|
| `POST /api/calls` `{ conversationId, type }` | caller | `start_call()`; rings the other person | 201 ringing · 200 busy, or the call already ringing between you |
| `POST /api/calls/:id/answer` `{ device }` | callee | ringing → accepted; other devices stop ringing | 200 · 409 already answered · 410 ended or rang out |
| `POST /api/calls/:id/decline` | callee | ringing → declined | 200 · 409 · 410 |
| `POST /api/calls/:id/cancel` | caller | ringing → cancelled | 200 · 409 · 410 |
| `POST /api/calls/:id/end` | either | accepted → ended, with seconds | 200 · 409 · 410 |
| `POST /api/calls/:id/join` `{ device }` | either | LiveKit token for this call only; records join time | 200 `{ token, url }` · 409 not accepted yet |
| `GET /api/calls/:id` | either | the call, expired first if overdue | 200 · 404 |
| `POST /api/calls/sweep` | schedule only (secret header) | rang-out and never-joined calls → missed | 200 `{ expired }` |

- Someone who isn't in a call gets **404**, so call ids can't be probed.
- Every body is checked with zod. Call codes are made on the server (`c-` + 12 random characters).
- Every change goes through `transition()` (the call rules) and then `updateIfState()`. If another device got there first, the answer is 409 with the call as it is now.

## Code

| File | Job |
|---|---|
| `features/calls/start-call.ts` | start, then ring |
| `features/calls/act-on-call.ts` | answer, decline, cancel, end, expire: rules + first-writer-wins save |
| `features/calls/join-call.ts` | participant check, record join, LiveKit token |
| `features/calls/sweep-calls.ts` | expire every overdue call |
| `services/livekit-token.ts` | LiveKit token: this room only, publish and subscribe, 2 h |
| `services/ringer.ts` | interface only here (ring, stop ringing). Apple push fills it in Design 03; until then open apps learn from Realtime |
| `routes/calls.ts` | HTTP, zod, `requireAuth` |

**New settings:** `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `SWEEP_SECRET`. They're optional in development and required in production.

## Decision for you
**Two new error codes, `CONFLICT` (409) and `GONE` (410).** The error format stays the same, but the list of codes grows, and the project rules say that needs your OK.
