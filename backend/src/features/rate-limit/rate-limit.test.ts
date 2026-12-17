import { describe, expect, it } from "vitest";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import {
  API_LIMITS,
  PEOPLE_SEARCH_LIMITS,
  PHONE_LOOKUP_LIMITS,
  createPeopleSearchLimit,
  createPhoneLookupLimit,
  createRateLimit,
} from "./rate-limit.js";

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

describe("phone lookup limit", () => {
  it("is its own hourly count: 30 for people, none for guests", async () => {
    expect(PHONE_LOOKUP_LIMITS).toEqual({
      user: { max: 30, windowSeconds: 3600 },
      guest: { max: 0, windowSeconds: 3600 },
    });
    const taken: [string, number, number][] = [];
    const limit = createPhoneLookupLimit({
      store: {
        take: (key, max, windowSeconds) => {
          taken.push([key, max, windowSeconds]);
          return Promise.resolve(-1);
        },
      },
    });
    await expect(limit.consume({ userId: "u1", kind: "user" }, 1)).resolves.toEqual({
      allowed: false,
    });
    expect(taken).toEqual([["phone-lookup:u1", 30, 3600]]);
  });

  it("refuses guests without counting anything", async () => {
    let counted = false;
    const limit = createPhoneLookupLimit({
      store: {
        take: () => {
          counted = true;
          return Promise.resolve(10);
        },
      },
    });
    await expect(limit.consume({ userId: "g1", kind: "guest" }, 1)).resolves.toEqual({
      allowed: false,
    });
    expect(counted).toBe(false);
  });
});

describe("people search limit", () => {
  it("counts searches per person per hour, apart from the API limit", async () => {
    const taken: [string, number, number][] = [];
    const limit = createPeopleSearchLimit({
      store: {
        take: (key, max, windowSeconds) => {
          taken.push([key, max, windowSeconds]);
          return Promise.resolve(5);
        },
      },
    });
    await expect(limit.consume({ userId: "u1", kind: "user" }, 1)).resolves.toEqual({
      allowed: true,
      remaining: 5,
    });
    expect(taken).toEqual([
      ["people-search:u1", PEOPLE_SEARCH_LIMITS.user.max, PEOPLE_SEARCH_LIMITS.user.windowSeconds],
    ]);
  });

  it("refuses guests and people over the limit", async () => {
    const limit = createPeopleSearchLimit({ store: { take: () => Promise.resolve(-1) } });
    await expect(limit.consume({ userId: "g1", kind: "guest" }, 1)).resolves.toEqual({
      allowed: false,
    });
    await expect(limit.consume({ userId: "u1", kind: "user" }, 1)).resolves.toEqual({
      allowed: false,
    });
  });
});
