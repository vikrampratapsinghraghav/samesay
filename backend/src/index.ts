import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv, type Env } from "./config/env.js";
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
// Phase 2 passes the Supabase health client here; until then /api/ready reports "not configured".
const app = createApp({
  logger,
  bodyLimitBytes: env.BODY_LIMIT_BYTES,
  readinessProbes: [databaseProbe(undefined)],
  readinessTimeoutMs: env.READINESS_TIMEOUT_MS,
});

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info("server started", { port: info.port, nodeEnv: env.NODE_ENV });
});
