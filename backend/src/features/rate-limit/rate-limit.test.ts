import { describe, expect, it } from "vitest";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import { API_LIMITS, createRateLimit } from "./rate-limit.js";

function setup(left: number) {
  const taken: [string, number, number][] = [];
  const store: Pick<RateLimitStore, "take"> = {
    take: (key, max, windowSeconds) => {
      taken.push([key, max, windowSeconds]);
      return Promise.resolve(left);
    },
  };
  return { limit: createRateLimit({ store }), taken };
}

describe("API rate limit", () => {
  it("people get 120 requests a minute, guests 30", () => {
    expect(API_LIMITS).toEqual({
      user: { max: 120, windowSeconds: 60 },
      guest: { max: 30, windowSeconds: 60 },
    });
  });

  it("counts each request against the person, with their limit", async () => {
    const { limit, taken } = setup(29);
    await expect(limit.consume({ userId: "g1", kind: "guest" }, 1)).resolves.toEqual({
      allowed: true,
      remaining: 29,
    });
    expect(taken).toEqual([["api:g1", 30, 60]]);
  });

  it("over the limit is refused", async () => {
    const { limit } = setup(-1);
    await expect(limit.consume({ userId: "u1", kind: "user" }, 1)).resolves.toEqual({
      allowed: false,
    });
  });
});
