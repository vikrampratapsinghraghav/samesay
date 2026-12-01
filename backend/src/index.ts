import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv, type Env } from "./config/env.js";
import { createSupabaseCallStore } from "./data/call-store.js";
import { createSupabaseAdmin } from "./data/supabase-client.js";
import { createSupabaseDatabaseHealth } from "./data/supabase-database-health.js";
import { createCalls } from "./features/calls/create-calls.js";
import { databaseProbe } from "./features/readiness/database-probe.js";
import { createSignInCheck } from "./features/sign-in-check/sign-in-check.js";
import { createLogger } from "./lib/logger.js";
import { requireAuth } from "./middleware/auth-guard.js";
import { createLiveKitTokens } from "./services/livekit-token.js";
import { realtimeOnlyRinger } from "./services/ringer.js";
import { createSupabaseTokenVerifier, supabaseSigningKeys } from "./services/supabase-token.js";

/** How long a sign-in check may take before the request is answered 503. */
const AUTH_TIMEOUT_MS = 3000;

function loadEnvOrExit(): Env {
  try {
    return loadEnv();
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}

const env = loadEnvOrExit();
const logger = createLogger({ level: env.LOG_LEVEL });

// Without Supabase settings (local dev before .env is filled in) /api/ready reports
// "not configured" and the call API isn't mounted.
const supabase =
  env.SUPABASE_URL && env.SUPABASE_SECRET_KEY
    ? {
        url: env.SUPABASE_URL,
        db: createSupabaseAdmin({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY }),
      }
    : undefined;

// Without LiveKit settings calls still ring and settle, but joining answers 503.
const tokens =
  env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
    ? createLiveKitTokens({
        url: env.LIVEKIT_URL,
        apiKey: env.LIVEKIT_API_KEY,
        apiSecret: env.LIVEKIT_API_SECRET,
      })
    : undefined;

const calls = supabase && {
  ...createCalls({
    store: createSupabaseCallStore(supabase.db),
    ringer: realtimeOnlyRinger,
    tokens,
  }),
  auth: requireAuth(
    createSignInCheck(
      createSupabaseTokenVerifier({
        supabaseUrl: supabase.url,
        keys: supabaseSigningKeys(supabase.url, AUTH_TIMEOUT_MS),
      }),
    ),
    { timeoutMs: AUTH_TIMEOUT_MS },
  ),
  sweepSecret: env.SWEEP_SECRET,
};

const app = createApp({
  logger,
  bodyLimitBytes: env.BODY_LIMIT_BYTES,
  readinessProbes: [databaseProbe(supabase && createSupabaseDatabaseHealth(supabase.db))],
  readinessTimeoutMs: env.READINESS_TIMEOUT_MS,
  ...(calls ? { calls } : {}),
});

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info("server started", { port: info.port, nodeEnv: env.NODE_ENV });
});
