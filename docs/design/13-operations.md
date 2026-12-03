# Design 13: Operations (kill switches, admin usage, audit log, error tracking, OpenAPI)

Status: **building** (group D). Shapes are in `docs/api/API.md`.

```
admin ─PUT /api/admin/features/:name──▶ feature_switches ──(cached 15 s)──▶ guards on calls / translation
  │                                         ▲
  └─GET /api/admin/usage──▶ admin_usage()   └── GET /api/features (any signed-in app)
        every admin request ──▶ admin_audit (written first; can't write = 503, nothing done)
```

## Kill switches

- Table `feature_switches (name, enabled, updated_at, updated_by)`, one row per switch: `calls`, `translation`, `voice_cloning`. A missing row means **on**, so a fresh database works.
- `GET /api/features` → `{ calls, translation, voiceCloning }` (signed in, rate limited). Read once per 15 s per server; if the read fails it answers 503 (deny when unsure), never a guess.
- `calls` off: starting and answering a call answer 503 "Calls are switched off for now. Try again later". Declining, cancelling, ending and the sweep still work, so nothing gets stuck.
- `translation` off: chat messages still send but arrive untranslated (`failed`), spending nothing; retry answers 503; answered calls don't start the translator.
- `voice_cloning` off: reported only (A3 isn't built yet).

## Admins and the audit log

- Admins are listed by user id in `ADMIN_USER_IDS` (env, comma-separated uuids). Anyone else gets **404** on `/api/admin/*`, the same as a route that doesn't exist.
- Every admin request writes one `admin_audit` row (admin id, action, target, details) **before** it acts. If the row can't be written, the request is 503 and nothing happens: no unaudited admin action.
- `PUT /api/admin/features/:name` `{ enabled }` → `{ features }`. Logs "feature switched" (name, enabled, admin id).
- `GET /api/admin/usage?days=7` (1–90) → one row per UTC day: new people, active people, messages, translated messages, calls, answered calls, call minutes, translated call minutes. Counts only, never names or text (`admin_usage()` SQL function, service role only).
- `GET /api/admin/audit?limit=50` → newest admin actions (also audited).

## Error tracking

- Free, no vendor: every unexpected error is already one `error` log line with the request id. Added: crashes outside a request (`unhandledRejection`, `uncaughtException`) are logged the same way before exit.
- A hosted tracker (e.g. Sentry) costs money past a free tier: **not added; the owner decides**. The reporter is one injected function, so adding one later is a single file.

## OpenAPI

- `docs/api/openapi.json` is generated from the `@samesay/contracts` schemas (`pnpm --filter @samesay/contracts openapi`). A test fails when the file is out of date, so it can't drift.
