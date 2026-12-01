import { timingSafeEqual } from "node:crypto";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { z } from "zod";
import {
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../errors/app-error.js";
import { toPublicCall } from "../features/calls/call-view.js";
import type { Calls } from "../features/calls/create-calls.js";
import type { AppEnv } from "../middleware/context.js";

export interface CallsRouteDeps extends Calls {
  auth: MiddlewareHandler<AppEnv>;
  /** Shared with the scheduler; without it the sweep endpoint refuses (503). */
  sweepSecret: string | undefined;
}

const device = z.string().regex(/^[A-Za-z0-9._-]{1,64}$/, "letters, digits, . _ - only (max 64)");
const startSchema = z.strictObject({ conversationId: z.uuid(), type: z.enum(["audio", "video"]) });
const deviceSchema = z.strictObject({ device });
const callId = z.uuid();

async function body<T>(c: Context<AppEnv>, schema: z.ZodType<T>): Promise<T> {
  const raw: unknown = await c.req.json().catch(() => undefined);
  const parsed = schema.safeParse(raw ?? {});
  if (!parsed.success) {
    throw new ValidationError(
      "Invalid request",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return parsed.data;
}

const me = (c: Context<AppEnv>): string => {
  const principal = c.get("principal");
  if (!principal) throw new UnauthorizedError();
  return principal.userId;
};

const idParam = (c: Context<AppEnv>): string => {
  const parsed = callId.safeParse(c.req.param("id"));
  if (!parsed.success) throw new NotFoundError("Call not found");
  return parsed.data;
};

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** /api/calls: every call action for the two people in it, plus the scheduler's sweep. */
export function callsRoute(deps: CallsRouteDeps) {
  const people = new Hono<AppEnv>()
    .use(deps.auth)
    .post("/", async (c) => {
      const input = await body(c, startSchema);
      const { call, created } = await deps.start({ callerId: me(c), ...input });
      return c.json({ call: toPublicCall(call) }, created && call.state === "ringing" ? 201 : 200);
    })
    .get("/:id", async (c) => {
      const call = await deps.get({ actorId: me(c), callId: idParam(c) });
      return c.json({ call: toPublicCall(call) });
    })
    .post("/:id/answer", async (c) => {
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
      const { device: d } = await body(c, deviceSchema);
      c.header("Cache-Control", "no-store");
      return c.json(await deps.join({ actorId: me(c), callId: idParam(c), device: d }));
    });
  for (const action of ["decline", "cancel", "end"] as const) {
    people.post(`/:id/${action}`, async (c) => {
      const call = await deps.act({ actorId: me(c), callId: idParam(c), action });
      return c.json({ call: toPublicCall(call) });
    });
  }

  return new Hono<AppEnv>()
    .post("/sweep", async (c) => {
      if (!deps.sweepSecret) throw new ServiceUnavailableError();
      if (!sameSecret(c.req.header("x-sweep-secret") ?? "", deps.sweepSecret)) {
        throw new UnauthorizedError();
      }
      return c.json(await deps.sweep());
    })
    .route("/", people);
}
