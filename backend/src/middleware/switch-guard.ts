import type { MiddlewareHandler } from "hono";
import { NotFoundError, ServiceUnavailableError, UnauthorizedError } from "../errors/app-error.js";
import { withTimeout } from "../lib/timeout.js";
import type { AppEnv } from "./context.js";

/**
 * A kill switch: when `isOn` says no, the route answers 503 with `message`. If `isOn` itself
 * fails, that error (503) stands: never a pass when unsure.
 */
export function requireSwitch(
  isOn: () => Promise<boolean>,
  message: string,
): MiddlewareHandler<AppEnv> {
  return async (_c, next) => {
    if (!(await isOn())) throw new ServiceUnavailableError(message);
    await next();
  };
}

/**
 * Only admins get through; anyone else gets 404, as if the route didn't exist. Runs after
 * `requireAuth`. A check that fails or times out is 503, never a pass.
 */
export function requireAdmin(
  isAdmin: (userId: string) => Promise<boolean>,
  { timeoutMs }: { timeoutMs: number },
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const principal = c.get("principal");
    if (principal?.kind !== "user") throw new NotFoundError();
    let admin: boolean;
    try {
      admin = await withTimeout(isAdmin(principal.userId), timeoutMs);
    } catch (err) {
      throw new ServiceUnavailableError(undefined, { cause: err });
    }
    if (!admin) throw new NotFoundError();
    await next();
  };
}

/**
 * Wraps the sign-in check so a missing or bad token is 404 instead of 401: routes that only
 * some people may use don't reveal that they exist.
 */
export function hiddenUnlessSignedIn(auth: MiddlewareHandler<AppEnv>): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    try {
      await auth(c, next);
    } catch (err) {
      if (err instanceof UnauthorizedError) throw new NotFoundError();
      throw err;
    }
  };
}
