import { describe, expect, it } from "vitest";
import type { Person } from "../../data/profile-store.js";
import { ValidationError } from "../../errors/app-error.js";
import { createPeopleSearch, PEOPLE_SEARCH_MAX } from "./people-search.js";

const person = (n: number): Person => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  name: `Zarina ${String(n)}`,
  username: `zarina${String(n)}`,
  lang: "uz",
  lastSeenAt: null,
});

function fakeProfiles(found: Person[]) {
  const asked: { viewerId: string; query: string; limit: number }[] = [];
  return {
    asked,
    profiles: {
      search: (viewerId: string, query: string, limit: number) => {
        asked.push({ viewerId, query, limit });
        return Promise.resolve(found.slice(0, limit));
      },
    },
  };
}

describe("createPeopleSearch", () => {
  it("asks the store with the trimmed text and at most 10 results", async () => {
    const { profiles, asked } = fakeProfiles(Array.from({ length: 15 }, (_, i) => person(i)));
    const people = await createPeopleSearch({ profiles })("me", "  Zar  ");
    expect(people).toHaveLength(PEOPLE_SEARCH_MAX);
    expect(asked).toEqual([{ viewerId: "me", query: "Zar", limit: 10 }]);
  });

  it("refuses fewer than 3 characters without asking the store", async () => {
    const { profiles, asked } = fakeProfiles([person(1)]);
    await expect(createPeopleSearch({ profiles })("me", " za ")).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(asked).toEqual([]);
  });

  it("never searches by phone number", async () => {
    const { profiles, asked } = fakeProfiles([person(1)]);
    await expect(createPeopleSearch({ profiles })("me", "+998 90 123")).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(createPeopleSearch({ profiles })("me", "998901")).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(asked).toEqual([]);
  });

  it("refuses text that is too long", async () => {
    const { profiles } = fakeProfiles([]);
    await expect(createPeopleSearch({ profiles })("me", "a".repeat(41))).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("passes a store failure on (the route answers 503)", async () => {
    const profiles = { search: () => Promise.reject(new Error("db down")) };
    await expect(createPeopleSearch({ profiles })("me", "zarina")).rejects.toThrow("db down");
  });
});
