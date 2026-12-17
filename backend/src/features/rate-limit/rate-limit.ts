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

/**
 * Finding people by phone number, per person per hour: enough to add family, too few to walk a
 * number range and learn who is on Samesay. Guests (no verified phone, free to create) get none.
 * Its own count, apart from the API limit above.
 */
export const PHONE_LOOKUP_LIMITS = {
  user: { max: 30, windowSeconds: 3600 },
  guest: { max: 0, windowSeconds: 3600 },
} as const;

export function createPhoneLookupLimit({
  store,
}: {
  store: Pick<RateLimitStore, "take">;
}): QuotaStore {
  return createKeyedLimit("phone-lookup", PHONE_LOOKUP_LIMITS, store);
}

/**
 * Searching people by name, per person per hour. The app waits for a pause in typing, so a
 * real search costs a few; this stops anyone paging through everyone. Guests get none.
 */
export const PEOPLE_SEARCH_LIMITS = {
  user: { max: 120, windowSeconds: 3600 },
  guest: { max: 0, windowSeconds: 3600 },
} as const;

export function createPeopleSearchLimit({
  store,
}: {
  store: Pick<RateLimitStore, "take">;
}): QuotaStore {
  return createKeyedLimit("people-search", PEOPLE_SEARCH_LIMITS, store);
}

type Limits = Record<"user" | "guest", { max: number; windowSeconds: number }>;

/** A count of its own (`<prefix>:<user>`), apart from the API limit; a max of 0 always refuses. */
function createKeyedLimit(
  prefix: string,
  limits: Limits,
  store: Pick<RateLimitStore, "take">,
): QuotaStore {
  return {
    async consume(principal) {
      const { max, windowSeconds } = limits[principal.kind];
      if (max === 0) return { allowed: false };
      const left = await store.take(`${prefix}:${principal.userId}`, max, windowSeconds);
      return left >= 0 ? { allowed: true, remaining: left } : { allowed: false };
    },
  };
}
