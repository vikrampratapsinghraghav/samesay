import type { MiddlewareHandler } from "hono";
import { NotFoundError, ServiceUnavailableError } from "../errors/app-error.js";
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
 * Only the listed admins get through; anyone else gets 404, as if the route didn't exist.
 * Runs after `requireAuth`.
 */
export function requireAdmin(adminIds: ReadonlySet<string>): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const principal = c.get("principal");
    if (principal?.kind !== "user" || !adminIds.has(principal.userId)) throw new NotFoundError();
    await next();
  };
}
