import { Hono, type MiddlewareHandler } from "hono";
import type { KillSwitches } from "../features/kill-switches/kill-switches.js";
import type { AppEnv } from "../middleware/context.js";

export interface FeaturesRouteDeps extends Pick<KillSwitches, "current"> {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

/** /api/features: which features are on right now (503 when that can't be told). */
export function featuresRoute(deps: FeaturesRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/", async (c) => {
      c.header("Cache-Control", "no-store");
      return c.json(await deps.current());
    });
}
