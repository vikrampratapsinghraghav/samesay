import { timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { ServiceUnavailableError, UnauthorizedError } from "../errors/app-error.js";
import type { AppEnv } from "./context.js";

function same(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * For server-to-server calls (the scheduler): the request must carry `secret` in `header`,
 * compared in constant time. Fail closed: no secret configured → 503; missing or wrong → 401.
 */
export function requireSecret(
  header: string,
  secret: string | undefined,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (!secret) throw new ServiceUnavailableError();
    if (!same(c.req.header(header) ?? "", secret)) throw new UnauthorizedError();
    await next();
  };
}
