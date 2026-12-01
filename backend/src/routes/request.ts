import type { Context } from "hono";
import type { z } from "zod";
import { UnauthorizedError, ValidationError } from "../errors/app-error.js";
import type { AppEnv } from "../middleware/context.js";

/** The JSON body, checked with `schema`; 400 with one detail per problem otherwise. */
export async function body<T>(c: Context<AppEnv>, schema: z.ZodType<T>): Promise<T> {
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

/** The signed-in person (requireAuth must run first). */
export const me = (c: Context<AppEnv>): string => {
  const principal = c.get("principal");
  if (!principal) throw new UnauthorizedError();
  return principal.userId;
};
