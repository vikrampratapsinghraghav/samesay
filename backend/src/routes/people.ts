import { Hono, type MiddlewareHandler } from "hono";
import { usernameSchema } from "../domain/username.js";
import { NotFoundError } from "../errors/app-error.js";
import type { Chats } from "../features/conversations/create-chats.js";
import type { AppEnv } from "../middleware/context.js";
import { me } from "./request.js";

export interface PeopleRouteDeps {
  findPerson: Chats["findPerson"];
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

/** /api/people/:username: one person by exact username (name, username, language only). */
export function peopleRoute(deps: PeopleRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .get("/:username", async (c) => {
      const parsed = usernameSchema.safeParse(c.req.param("username"));
      if (!parsed.success) throw new NotFoundError("Nobody has that username");
      return c.json({ person: await deps.findPerson(me(c), parsed.data) });
    });
}
