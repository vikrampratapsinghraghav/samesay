import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "./context.js";

/**
 * Tells `seen` who made this signed-in request (for last seen), then carries on. Runs after
 * `requireAuth`; `seen` must never throw or block, and without a principal it isn't called.
 */
export function trackSeen(seen: (userId: string) => void): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const principal = c.get("principal");
    if (principal) seen(principal.userId);
    await next();
  };
}
