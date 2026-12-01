import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { Devices } from "../features/devices/devices.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me } from "./request.js";

export interface DevicesRouteDeps extends Devices {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

// APNs tokens are hex; FCM tokens use letters, digits and - _ :
const token = z.string().regex(/^[A-Za-z0-9:_-]{32,4096}$/, "not a push token");
const registerSchema = z.strictObject({
  token,
  deviceId: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, "letters, digits, . _ - only (max 64)"),
  platform: z.enum(["ios", "android"]),
  environment: z.enum(["sandbox", "production"]),
  // iPhones send two tokens: "calls" (VoIP, rings) and "messages" (notifications).
  purpose: z.enum(["calls", "messages"]).default("calls"),
});

/** /api/devices: a phone says "ring and notify me here" after sign-in, and forgets itself on sign-out. */
export function devicesRoute(deps: DevicesRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .post("/", async (c) => {
      await deps.register({ userId: me(c), ...(await body(c, registerSchema)) });
      return c.body(null, 204);
    })
    .delete("/", async (c) => {
      const input = await body(c, z.strictObject({ token }));
      await deps.remove({ userId: me(c), token: input.token });
      return c.body(null, 204);
    });
}
