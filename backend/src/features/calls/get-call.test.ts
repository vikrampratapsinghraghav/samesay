import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { NotFoundError } from "../../errors/app-error.js";
import { createActOnCall } from "./act-on-call.js";
import { createGetCall } from "./get-call.js";

const T0 = new Date("2026-12-01T12:00:00Z");

function setup() {
  let clock = T0;
  const now = () => clock;
  const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now });
  const ringer = { ring: () => Promise.resolve(), stop: () => Promise.resolve() };
  const get = createGetCall({ store, act: createActOnCall({ store, ringer, now }), now });
  const ring = () =>
    store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
  return { get, ring, at: (s: number) => (clock = new Date(T0.getTime() + s * 1000)) };
}

describe("get a call", () => {
  it("either person can read it", async () => {
    const { get, ring } = setup();
    const call = await ring();
    expect((await get({ actorId: "b", callId: call.id })).state).toBe("ringing");
  });

  it("an overdue call is shown as missed, not still ringing", async () => {
    const { get, ring, at } = setup();
    const call = await ring();
    at(50);
    expect((await get({ actorId: "a", callId: call.id })).state).toBe("missed");
  });

  it("someone outside the call gets 404", async () => {
    const { get, ring } = setup();
    const call = await ring();
    await expect(get({ actorId: "z", callId: call.id })).rejects.toBeInstanceOf(NotFoundError);
  });
});
