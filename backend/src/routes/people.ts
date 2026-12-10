import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import { usernameSchema } from "../domain/username.js";
import { NotFoundError, ValidationError } from "../errors/app-error.js";
import type { Chats } from "../features/conversations/create-chats.js";
import type { createPeopleSearch } from "../features/people-search/people-search.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me } from "./request.js";

export interface PeopleRouteDeps {
  findPerson: Chats["findPerson"];
  findPersonByPhone: Chats["findPersonByPhone"];
  searchPeople: ReturnType<typeof createPeopleSearch>;
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
  /** The tighter hourly limit on phone lookups; runs after `limit`. */
  lookupLimit: MiddlewareHandler<AppEnv>;
  /** The hourly limit on searches; runs after `limit`. */
  searchLimit: MiddlewareHandler<AppEnv>;
}

/** A full international number, e.g. +998901234567. Sent in the body so it stays out of logs. */
const phoneLookup = z.strictObject({
  phone: z
    .string()
    .regex(/^\+[1-9][0-9]{6,14}$/, "a full number with country code, like +998901234567"),
});

/** The search text: names and usernames only; the feature checks length and refuses phones. */
const searchQuery = z.string().max(200);

/**
 * GET /api/people/search?q=: up to 10 people by name or username; /api/people/:username: one
 * person by exact username; POST /api/people/lookup: by full phone number. All return name,
 * username and language only, never a phone.
 */
export function peopleRoute(deps: PeopleRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .post("/lookup", deps.lookupLimit, async (c) => {
      const { phone } = await body(c, phoneLookup);
      return c.json({ person: await deps.findPersonByPhone(me(c), phone) });
    })
    .get("/search", deps.searchLimit, async (c) => {
      const q = c.req.query("q");
      // Without ?q= this is the person whose username is "search".
      if (q === undefined) return c.json({ person: await deps.findPerson(me(c), "search") });
      const parsed = searchQuery.safeParse(q);
      if (!parsed.success) throw new ValidationError("Type 3 to 40 characters");
      return c.json({ people: await deps.searchPeople(me(c), parsed.data) });
    })
    .get("/:username", async (c) => {
      const parsed = usernameSchema.safeParse(c.req.param("username"));
      if (!parsed.success) throw new NotFoundError("Nobody has that username");
      return c.json({ person: await deps.findPerson(me(c), parsed.data) });
    });
}
