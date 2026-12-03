import { z } from "zod";
import { parseValue } from "./postgrest.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface RateLimitStore {
  /** Counts `cost` (default 1) for `key`; resolves how much is left in the window (negative: over). */
  take(key: string, max: number, windowSeconds: number, cost?: number): Promise<number>;
  /** How much is left for `key` in the current window, without counting anything. */
  peek(key: string, max: number, windowSeconds: number): Promise<number>;
}

/** Counted in the database, so every server instance shares the same limits. */
export function createSupabaseRateLimitStore(db: SupabaseAdmin): RateLimitStore {
  return {
    async take(key, max, windowSeconds, cost = 1) {
      return parseValue(
        z.number().int(),
        await db.rpc("take_rate_limit", {
          p_key: key,
          p_max: max,
          p_window_seconds: windowSeconds,
          p_cost: cost,
        }),
      );
    },

    async peek(key, max, windowSeconds) {
      return parseValue(
        z.number().int(),
        await db.rpc("peek_rate_limit", {
          p_key: key,
          p_max: max,
          p_window_seconds: windowSeconds,
        }),
      );
    },
  };
}
