import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { QuotaStore } from "../../domain/guards.js";

/** Requests per person per minute on the call and device APIs; guests are cheap to create. */
export const API_LIMITS = {
  user: { max: 120, windowSeconds: 60 },
  guest: { max: 30, windowSeconds: 60 },
} as const;

/**
 * The quota store behind `requireQuota`: one request costs one hit in the person's window.
 * When the count can't be checked, the store rejects and the guard answers 503.
 */
export function createRateLimit({ store }: { store: Pick<RateLimitStore, "take"> }): QuotaStore {
  return {
    async consume(principal) {
      const { max, windowSeconds } = API_LIMITS[principal.kind];
      const left = await store.take(`api:${principal.userId}`, max, windowSeconds);
      return left >= 0 ? { allowed: true, remaining: left } : { allowed: false };
    },
  };
}
