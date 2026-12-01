import type { MiddlewareHandler } from "hono";
import type { AuthVerifier } from "../domain/guards.js";
import { principalSchema, type Principal } from "../domain/principal.js";
import { ServiceUnavailableError, UnauthorizedError } from "../errors/app-error.js";
import { addLogContext } from "../lib/log-context.js";
import { withTimeout } from "../lib/timeout.js";
import type { AppEnv } from "./context.js";

// The scheme is case-insensitive (RFC 7235); the token charset is case-insensitive anyway.
const BEARER = /^Bearer ([A-Za-z0-9\-._~+/]{1,4096}=*)$/i;

async function verifyOrFail(verifier: AuthVerifier, token: string, timeoutMs: number) {
  try {
    return await withTimeout(verifier.verify(token), timeoutMs);
  } catch (err) {
    throw new ServiceUnavailableError(undefined, { cause: err });
  }
}

/**
 * Fail closed: no or malformed token → 401; rejected token → 401;
 * verifier error, timeout or malformed answer → 503. Only a valid principal passes.
 */
export function requireAuth(
  verifier: AuthVerifier,
  { timeoutMs }: { timeoutMs: number },
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = BEARER.exec(c.req.header("authorization") ?? "")?.[1];
    if (!token) throw new UnauthorizedError();

    const result: Principal | null = await verifyOrFail(verifier, token, timeoutMs);
    if (result === null) throw new UnauthorizedError();

    const parsed = principalSchema.safeParse(result);
    if (!parsed.success) {
      throw new ServiceUnavailableError(undefined, { cause: parsed.error });
    }
    c.set("principal", parsed.data);
    addLogContext({ userId: parsed.data.userId });
    await next();
  };
}
