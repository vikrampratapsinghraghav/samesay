import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface RateLimitStore {
  /** Counts `cost` (default 1) for `key`; resolves how much is left in the window (negative: over). */
  take(key: string, max: number, windowSeconds: number, cost?: number): Promise<number>;
}

/** Counted in the database, so every server instance shares the same limits. */
export function createSupabaseRateLimitStore(db: SupabaseAdmin): RateLimitStore {
  return {
    async take(key, max, windowSeconds, cost = 1) {
      const { data, error } = await db.rpc("take_rate_limit", {
        p_key: key,
        p_max: max,
        p_window_seconds: windowSeconds,
        p_cost: cost,
      });
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = z.number().int().safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data;
    },
  };
}
