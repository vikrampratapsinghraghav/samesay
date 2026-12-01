import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv, type Env } from "./config/env.js";
import { createSupabaseAdmin } from "./data/supabase-client.js";
import { createSupabaseDatabaseHealth } from "./data/supabase-database-health.js";
import { databaseProbe } from "./features/readiness/database-probe.js";
import { createLogger } from "./lib/logger.js";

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
// Without Supabase settings (local dev before .env is filled in) /api/ready reports "not configured".
const db =
  env.SUPABASE_URL && env.SUPABASE_SECRET_KEY
    ? createSupabaseAdmin({ url: env.SUPABASE_URL, secretKey: env.SUPABASE_SECRET_KEY })
    : undefined;
const app = createApp({
  logger,
  bodyLimitBytes: env.BODY_LIMIT_BYTES,
  readinessProbes: [databaseProbe(db && createSupabaseDatabaseHealth(db))],
  readinessTimeoutMs: env.READINESS_TIMEOUT_MS,
});

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info("server started", { port: info.port, nodeEnv: env.NODE_ENV });
});
