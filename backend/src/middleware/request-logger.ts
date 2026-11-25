import type { MiddlewareHandler } from "hono";
import type { Logger } from "../lib/logger.js";
import type { AppEnv } from "./context.js";

/** One structured line per request. Logs the path only: query strings can carry tokens. */
export function requestLogger(logger: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const start = performance.now();
    await next();
    const status = c.res.status;
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info";
    logger[level]("request", {
      requestId: c.get("requestId"),
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs: Math.round(performance.now() - start),
    });
  };
}
