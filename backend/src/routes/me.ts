import { appLanguageSchema } from "@samesay/contracts";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { usernameSchema } from "../domain/username.js";
import type { AccountUseCases, Me } from "../features/account/account.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me } from "./request.js";

export interface AccountRouteDeps extends AccountUseCases {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

const updateSchema = z.strictObject({
  name: z.string().trim().min(1, "can't be empty").max(40, "at most 40 characters").optional(),
  lang: appLanguageSchema.optional(),
});

const toPublicMe = (m: Me) => ({
  ...m,
  usernameChangeableAt: m.usernameChangeableAt?.toISOString() ?? null,
});

/** /api/me: your own account. Only ever about the signed-in person. */
export function meRoute(deps: AccountRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/", async (c) => c.json({ me: toPublicMe(await deps.me(me(c))) }))
    .patch("/", async (c) => {
      const { name, lang } = await body(c, updateSchema);
      const changes = { ...(name ? { name } : {}), ...(lang ? { lang } : {}) };
      return c.json({ me: toPublicMe(await deps.update(me(c), changes)) });
    })
    .delete("/", async (c) => {
      await body(c, z.strictObject({ confirm: z.literal("DELETE", 'send "DELETE" to confirm') }));
      await deps.deleteAccount(me(c));
      return c.body(null, 204);
    })
    .put("/username", async (c) => {
      const { username } = await body(c, z.strictObject({ username: usernameSchema }));
      return c.json({ me: toPublicMe(await deps.changeUsername(me(c), username)) });
    });
}

/** /api/usernames/:username: is this name free? (while typing on first run) */
export function usernamesRoute(deps: AccountRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/:username", async (c) => {
      const parsed = usernameSchema.safeParse(c.req.param("username"));
      if (!parsed.success) return c.json({ available: false });
      return c.json({ available: await deps.usernameAvailable(me(c), parsed.data) });
    });
}
