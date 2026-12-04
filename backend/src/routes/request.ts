import type { Context } from "hono";
import { z } from "zod";
import { UnauthorizedError, ValidationError } from "../errors/app-error.js";
import type { AppEnv } from "../middleware/context.js";

function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ValidationError(
      "Invalid request",
      parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return parsed.data;
}

/** The JSON body, checked with `schema`; 400 with one detail per problem otherwise. */
export async function body<T>(c: Context<AppEnv>, schema: z.ZodType<T>): Promise<T> {
  const raw: unknown = await c.req.json().catch(() => undefined);
  return parse(schema, raw ?? {});
}

/** A multipart form, checked with `schema`; a body that isn't a form is 400 too. */
export async function form<T>(c: Context<AppEnv>, schema: z.ZodType<T>): Promise<T> {
  const raw: unknown = await c.req.parseBody().catch(() => undefined);
  return parse(schema, raw ?? {});
}

/** The query string, checked with `schema`; 400 with one detail per problem otherwise. */
export const query = <T>(c: Context<AppEnv>, schema: z.ZodType<T>): T =>
  parse(schema, c.req.query());

/** The signed-in person (requireAuth must run first). */
export const me = (c: Context<AppEnv>): string => {
  const principal = c.get("principal");
  if (!principal) throw new UnauthorizedError();
  return principal.userId;
};

/** An app install's id for itself: which phone registered, which phone answered. */
export const deviceId = z
  .string()
  .regex(/^[A-Za-z0-9._-]{1,64}$/, "letters, digits, . _ - only (max 64)");
