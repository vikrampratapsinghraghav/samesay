import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { createActOnCall } from "./act-on-call.js";
import { createRoomEnded } from "./room-ended.js";

const T0 = new Date("2026-12-01T12:00:00Z");

function setup() {
  let clock = T0;
  const now = () => clock;
  const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now });
  const act = createActOnCall({
    store,
    ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
    now,
  });
  const roomEnded = createRoomEnded({ store, act });
  const start = () =>
    store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
  return {
    store,
    act,
    roomEnded,
    start,
    at: (s: number) => (clock = new Date(T0.getTime() + s * 1000)),
  };
}

describe("room ended (LiveKit says everyone left)", () => {
  it("ends a call that was still marked as going, with its length", async () => {
    const { store, act, roomEnded, start, at } = setup();
    const call = await start();
    at(5);
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    at(95);
    await roomEnded("c-aaaaaaaaaaaa");
    expect(await store.find(call.id)).toMatchObject({ state: "ended", seconds: 90 });
  });

  it("leaves a call that already ended, and unknown rooms, alone", async () => {
    const { store, act, roomEnded, start } = setup();
    const call = await start();
    await act({ actorId: "b", callId: call.id, action: "decline" });
    await expect(roomEnded("c-aaaaaaaaaaaa")).resolves.toBeUndefined();
    expect((await store.find(call.id))?.state).toBe("declined");
    await expect(roomEnded("c-zzzzzzzzzzzz")).resolves.toBeUndefined();
  });

  it("a ringing call is left to the ring timer (the caller's room can empty while it rings)", async () => {
    const { store, roomEnded, start } = setup();
    const call = await start();
    await roomEnded("c-aaaaaaaaaaaa");
    expect((await store.find(call.id))?.state).toBe("ringing");
  });
});
