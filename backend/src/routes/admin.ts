import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { NotFoundError } from "../errors/app-error.js";
import type { Admin } from "../features/admin/admin.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me, query } from "./request.js";

export interface AdminRouteDeps extends Admin {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
  /** Lets only admins through; everyone else gets 404. Runs after `limit`. */
  admin: MiddlewareHandler<AppEnv>;
}

const featureName = z.enum(["calls", "translation", "voiceCloning"]);
const usageQuery = z.strictObject({ days: z.coerce.number().int().min(1).max(90).default(7) });
const auditQuery = z.strictObject({ limit: z.coerce.number().int().min(1).max(200).default(50) });

/** /api/admin: kill switches, usage counts and the audit log. Admins only. */
export function adminRoute(deps: AdminRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .use(deps.admin)
    .put("/features/:name", async (c) => {
      const name = featureName.safeParse(c.req.param("name"));
      if (!name.success) throw new NotFoundError();
      const { enabled } = await body(c, z.strictObject({ enabled: z.boolean() }));
      return c.json(await deps.setFeature(me(c), name.data, enabled));
    })
    .get("/usage", async (c) => {
      const { days } = query(c, usageQuery);
      c.header("Cache-Control", "no-store");
      return c.json({ days: await deps.usage(me(c), days) });
    })
    .get("/audit", async (c) => {
      const { limit } = query(c, auditQuery);
      const entries = await deps.audit(me(c), limit);
      c.header("Cache-Control", "no-store");
      return c.json({
        entries: entries.map((e) => ({ ...e, createdAt: e.createdAt.toISOString() })),
      });
    });
}
