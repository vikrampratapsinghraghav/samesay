import { Hono, type Context, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { NotFoundError } from "../errors/app-error.js";
import { toPublicCall } from "../features/calls/call-view.js";
import type { Calls } from "../features/calls/create-calls.js";
import type { AppEnv } from "../middleware/context.js";
import { requireSecret } from "../middleware/secret-guard.js";
import { body, deviceId, me, query } from "./request.js";

export interface CallsRouteDeps extends Calls {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
  /** The `calls` kill switch, on starting and answering only, so a call can always end. */
  callsOn: MiddlewareHandler<AppEnv>;
  /** Shared with the scheduler; without it the sweep endpoint refuses (503). */
  sweepSecret: string | undefined;
}

const startSchema = z.strictObject({ conversationId: z.uuid(), type: z.enum(["audio", "video"]) });
const deviceSchema = z.strictObject({ device: deviceId });
const declineSchema = z.strictObject({ device: deviceId.optional() });
const callId = z.uuid();
const historySchema = z.strictObject({
  before: z.iso
    .datetime({ offset: true })
    .transform((s) => new Date(s))
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const idParam = (c: Context<AppEnv>): string => {
  const parsed = callId.safeParse(c.req.param("id"));
  if (!parsed.success) throw new NotFoundError("Call not found");
  return parsed.data;
};

/** /api/calls: every call action for the two people in it, plus the scheduler's sweep. */
export function callsRoute(deps: CallsRouteDeps) {
  const people = new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .post("/", deps.callsOn, async (c) => {
      const input = await body(c, startSchema);
      const { call, created } = await deps.start({ callerId: me(c), ...input });
      return c.json({ call: toPublicCall(call) }, created && call.state === "ringing" ? 201 : 200);
    })
    .get("/", async (c) => {
      const { before, limit } = query(c, historySchema);
      const items = await deps.list({ userId: me(c), limit, ...(before ? { before } : {}) });
      return c.json({
        items: items.map(({ call, other }) => ({ call: toPublicCall(call), other })),
      });
    })
    .get("/:id", async (c) => {
      const call = await deps.get({ actorId: me(c), callId: idParam(c) });
      return c.json({ call: toPublicCall(call) });
    })
    .post("/:id/answer", deps.callsOn, async (c) => {
      const { device: d } = await body(c, deviceSchema);
      const call = await deps.act({
        actorId: me(c),
        callId: idParam(c),
        action: "answer",
        device: d,
      });
      return c.json({ call: toPublicCall(call) });
    })
    .post("/:id/join", async (c) => {
      c.header("Cache-Control", "no-store");
      return c.json(await deps.join({ actorId: me(c), callId: idParam(c) }));
    })
    .post("/:id/decline", async (c) => {
      // Older apps send no device; their phone then gets the stop push too.
      const { device: d } = await body(c, declineSchema);
      const call = await deps.act({
        actorId: me(c),
        callId: idParam(c),
        action: "decline",
        ...(d ? { device: d } : {}),
      });
      return c.json({ call: toPublicCall(call) });
    });
  for (const action of ["cancel", "end"] as const) {
    people.post(`/:id/${action}`, async (c) => {
      const call = await deps.act({ actorId: me(c), callId: idParam(c), action });
      return c.json({ call: toPublicCall(call) });
    });
  }

  return new Hono<AppEnv>()
    .post("/sweep", requireSecret("x-sweep-secret", deps.sweepSecret), async (c) =>
      c.json(await deps.sweep()),
    )
    .route("/", people);
}
