import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";

interface Result {
  data: unknown;
  error: { message: string } | null;
}

/** A database error is an outage (503) for the caller; its details stay in the cause for logs. */
export function check(error: { message: string } | null): void {
  if (error) throw new ServiceUnavailableError(undefined, { cause: error });
}

/** The rows of a result, checked with `schema`. Rows that don't match are an outage, not data. */
export function parseRows<S extends z.ZodType>(schema: S, { data, error }: Result): z.output<S>[] {
  check(error);
  const parsed = z.array(schema).safeParse(data);
  if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
  return parsed.data;
}

/** A single checked value (e.g. what a database function returns). */
export function parseValue<S extends z.ZodType>(schema: S, { data, error }: Result): z.output<S> {
  check(error);
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
  return parsed.data;
}

/** ISO timestamp from the database, as a Date. */
export const dbDate = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
