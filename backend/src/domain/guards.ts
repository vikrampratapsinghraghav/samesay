import { z } from "zod";
import type { Principal } from "./principal.js";

/** Turns a bearer token into a principal. Resolves `null` for an invalid token; rejects when it cannot tell. */
export interface AuthVerifier {
  verify(token: string): Promise<Principal | null>;
}

export const quotaDecisionSchema = z.discriminatedUnion("allowed", [
  z.strictObject({ allowed: z.literal(true), remaining: z.number().int().nonnegative() }),
  z.strictObject({ allowed: z.literal(false) }),
]);

type QuotaDecision = z.infer<typeof quotaDecisionSchema>;

/**
 * Spends `cost` units of a principal's budget. Rejects when the budget cannot be checked.
 * The guard gives up after its timeout, but a slow call may still commit: implementations
 * must be atomic and either finish fast or refund work that lands after the timeout.
 */
export interface QuotaStore {
  consume(principal: Principal, cost: number): Promise<QuotaDecision>;
}

/** Default until real auth exists: every token is rejected. */
export const denyAllVerifier: AuthVerifier = {
  verify: () => Promise.resolve(null),
};

/** Default until a real quota store exists: the budget can never be confirmed, so nothing passes. */
export const unavailableQuotaStore: QuotaStore = {
  consume: () => Promise.reject(new Error("Quota store not configured")),
};
