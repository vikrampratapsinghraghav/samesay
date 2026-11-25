import type { MiddlewareHandler } from "hono";
import { quotaDecisionSchema, type QuotaStore } from "../domain/guards.js";
import {
  RateLimitedError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../errors/app-error.js";
import { withTimeout } from "../lib/timeout.js";
import type { AppEnv } from "./context.js";

/**
 * Fail closed: must run after requireAuth (401 otherwise); used-up budget → 429;
 * store error, timeout or ambiguous answer → 503. Only an explicit allow passes.
 */
export function requireQuota(
  store: QuotaStore,
  { cost, timeoutMs }: { cost: number; timeoutMs: number },
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const principal = c.get("principal");
    if (!principal) throw new UnauthorizedError();

    let raw: unknown;
    try {
      raw = await withTimeout(store.consume(principal, cost), timeoutMs);
    } catch (err) {
      throw new ServiceUnavailableError(undefined, { cause: err });
    }

    const decision = quotaDecisionSchema.safeParse(raw);
    if (!decision.success) {
      throw new ServiceUnavailableError(undefined, { cause: decision.error });
    }
    if (!decision.data.allowed) throw new RateLimitedError();
    await next();
  };
}
