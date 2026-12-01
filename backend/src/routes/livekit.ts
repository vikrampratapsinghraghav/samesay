import { Hono } from "hono";
import { UnauthorizedError } from "../errors/app-error.js";
import type { LiveKitEvents } from "../features/calls/livekit-events.js";
import type { AppEnv } from "../middleware/context.js";

/** POST /api/livekit/webhook: LiveKit Cloud calls this; no sign-in, the event is signed instead. */
export function livekitRoute(handle: LiveKitEvents) {
  return new Hono<AppEnv>().post("/webhook", async (c) => {
    const result = await handle(await c.req.text(), c.req.header("authorization"));
    if (result === "unsigned") throw new UnauthorizedError();
    return c.json({ ok: true });
  });
}
