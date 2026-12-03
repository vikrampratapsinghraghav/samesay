import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { NotFoundError } from "../errors/app-error.js";
import type { Blocks } from "../features/blocks/blocks.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me } from "./request.js";

export interface BlocksRouteDeps extends Blocks {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

/** /api/blocks: who you blocked, block someone, lift a block. */
export function blocksRoute(deps: BlocksRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/", async (c) => c.json({ people: await deps.list(me(c)) }))
    .post("/", async (c) => {
      const { userId } = await body(c, z.strictObject({ userId: z.uuid() }));
      await deps.block(me(c), userId);
      return c.body(null, 204);
    })
    .delete("/:userId", async (c) => {
      const parsed = z.uuid().safeParse(c.req.param("userId"));
      if (!parsed.success) throw new NotFoundError("Person not found");
      await deps.unblock(me(c), parsed.data);
      return c.body(null, 204);
    });
}
