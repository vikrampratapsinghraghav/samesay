import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import type { Person } from "../../data/profile-store.js";
import { createListCalls } from "./list-calls.js";

const T0 = new Date("2026-12-01T12:00:00Z");
const PEOPLE: Record<string, Person> = {
  b: { id: "b", name: "Anna", username: "anna", lang: "uz", lastSeenAt: null },
  c: { id: "c", name: "Carl", username: "carl", lang: "en", lastSeenAt: null },
};

function setup() {
  let clock = T0;
  const store = createMemoryCallStore({
    members: { ab: ["a", "b"], ac: ["a", "c"] },
    now: () => clock,
  });
  const asked: string[][] = [];
  const list = createListCalls({
    store,
    people: (ids) => {
      asked.push([...ids]);
      return Promise.resolve(ids.flatMap((id) => (PEOPLE[id] ? [PEOPLE[id]] : [])));
    },
  });
  const call = async (callerId: string, conversationId: string, code: string) => {
    const c = await store.start({
      callerId,
      conversationId,
      type: "audio",
      code,
      ringSeconds: 45,
      ringLimit: 5,
    });
    await store.updateIfState(c.id, "ringing", { state: "missed", endedAt: clock });
    clock = new Date(clock.getTime() + 60_000);
    return c;
  };
  return { list, call, asked };
}

describe("call history", () => {
  it("each call comes with the other person, newest first, in one profile lookup", async () => {
    const { list, call, asked } = setup();
    await call("a", "ab", "c-aaaaaaaaaaaa");
    await call("c", "ac", "c-cccccccccccc");
    const items = await list({ userId: "a", limit: 10 });
    expect(items.map((i) => [i.call.code, i.other.name])).toEqual([
      ["c-cccccccccccc", "Carl"],
      ["c-aaaaaaaaaaaa", "Anna"],
    ]);
    expect(asked).toEqual([["c", "b"]]);
  });

  it("a call whose other person has no profile any more is left out", async () => {
    const { list, call } = setup();
    await call("a", "ab", "c-aaaaaaaaaaaa");
    const items = await createListCalls({
      store: {
        listForUser: () => list({ userId: "a", limit: 10 }).then((i) => i.map((x) => x.call)),
      },
      people: () => Promise.resolve([]),
    })({ userId: "a", limit: 10 });
    expect(items).toEqual([]);
  });

  it("no calls means no profile lookup", async () => {
    const { list, asked } = setup();
    await expect(list({ userId: "a", limit: 10 })).resolves.toEqual([]);
    expect(asked).toEqual([]);
  });
});
