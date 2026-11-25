# Backend architecture

Hono + TypeScript API for Samesay. `src/app.ts` composes the app from injected dependencies (no side effects); `src/index.ts` is the only place that reads the environment, builds real dependencies and starts the server.

## Layers

Imports only go downward. ESLint (`eslint.config.js`, `LAYERS`) fails the build on an upward import.

| Folder        | Owns                                                                        | May import                                        |
| ------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| `routes/`     | HTTP: parse input with zod, call a feature, shape the response              | features, domain, middleware (types), errors, lib |
| `middleware/` | Cross-request concerns: request id, logging, errors, auth/quota guards      | domain, errors, lib                               |
| `features/`   | Use cases; combine domain rules with data/services through their interfaces | domain, data, services, errors, lib               |
| `domain/`     | Types, zod schemas and interfaces (contracts). No I/O                       | lib                                               |
| `data/`       | Database access (Supabase in Phase 2) behind interfaces                     | errors, lib, config                               |
| `services/`   | External APIs (Claude, ElevenLabs, LiveKit, Twilio, APNs) behind interfaces | errors, lib, config                               |
| `errors/`     | `AppError` hierarchy and the client error envelope                          | lib                                               |
| `lib/`        | Generic helpers: logger, timeout                                            | nothing app-specific                              |
| `config/`     | Typed env (`loadEnv`), validated at startup                                 | lib                                               |

## Request pipeline

Fixed order in `createApp`:

1. `requestId`: reuses a well-formed `x-request-id`, otherwise generates one.
2. `requestLogger`: one JSON line per request (path only, never the query string), logged after the error handler so it records the final status.
3. `secureHeaders`: on every response, including 404 and 500. CSP `default-src 'none'`.
4. `bodyLimit`: `BODY_LIMIT_BYTES`, 413 before any route reads the body.
5. Routes. Then `notFound` → 404 envelope, `onError` → envelope; unknown errors become a generic 500 and are logged with their cause.

## Error contract

Every error response is `{ "error": { "code", "message", "requestId", "details?" } }` (`errors/envelope.ts`). `message` is always safe to show; internal messages stay in logs.

## Fail-closed rules

- `requireAuth(verifier)`: only a schema-valid principal passes. Missing/bad token or rejected token → 401; verifier error, timeout or malformed answer → 503.
- `requireQuota(store)`: needs a principal (401 otherwise). Used-up budget → 429; store error, timeout or ambiguous answer → 503.
- Defaults `denyAllVerifier` and `unavailableQuotaStore` deny everything until real ones are wired.
- `/api/ready`: 200 only when at least one probe exists and every probe returns exactly `ok: true`. The database probe also requires RLS on every table. Probe errors are reported as `error`/`timeout`, never with their message.

## Endpoints

- `GET /api/health`: liveness, always `{ "status": "ok" }`.
- `GET /api/ready`: readiness report; 503 until Phase 2 passes a Supabase `DatabaseHealth` into `databaseProbe` in `index.ts`.
