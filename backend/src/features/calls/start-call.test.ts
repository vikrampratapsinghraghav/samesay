import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { ForbiddenError, RateLimitedError } from "../../errors/app-error.js";
import type { Ringer, RingTarget } from "../../domain/ringer.js";
import { createStartCall, newCallCode } from "./start-call.js";

function setup() {
  const rings: RingTarget[] = [];
  const ringer: Ringer = {
    ring: (call) => {
      rings.push(call);
      return Promise.resolve();
    },
    stop: () => Promise.resolve(),
  };
  const store = createMemoryCallStore({
    members: { ab: ["a", "b"], cb: ["c", "b"] },
    now: () => new Date("2026-12-01T12:00:00Z"),
  });
  let n = 0;
  const start = createStartCall({ store, ringer, newCode: () => `c-code0000000${String(n++)}` });
  return { start, rings };
}

describe("start a call", () => {
  it("makes a ringing call and rings the other person", async () => {
    const { start, rings } = setup();
    const { call, created } = await start({ callerId: "a", conversationId: "ab", type: "video" });
    expect(created).toBe(true);
    expect(call).toMatchObject({ state: "ringing", type: "video", calleeId: "b" });
    expect(rings).toEqual([expect.objectContaining({ callId: call.id, calleeId: "b" })]);
  });

  it("calling back while they're calling you joins that call and doesn't ring again", async () => {
    const { start, rings } = setup();
    const first = await start({ callerId: "a", conversationId: "ab", type: "audio" });
    const second = await start({ callerId: "b", conversationId: "ab", type: "audio" });
    expect(second.call.id).toBe(first.call.id);
    expect(second.created).toBe(false);
    expect(rings).toHaveLength(1);
  });

  it("a busy person gives a busy record and no ring", async () => {
    const { start, rings } = setup();
    await start({ callerId: "a", conversationId: "ab", type: "audio" });
    const busy = await start({ callerId: "c", conversationId: "cb", type: "audio" });
    expect(busy.call.state).toBe("busy");
    expect(rings).toHaveLength(1);
  });

  it("call codes are c- and 12 lowercase letters or digits, and differ", () => {
    const codes = new Set(Array.from({ length: 50 }, newCallCode));
    expect(codes.size).toBe(50);
    for (const code of codes) expect(code).toMatch(/^c-[a-z0-9]{12}$/);
  });
  it("calling into a chat you're not in is 403; too many rings an hour is 429", async () => {
    const { start } = setup();
    await expect(start({ callerId: "z", conversationId: "ab", type: "audio" })).rejects.toEqual(
      new ForbiddenError("You can only call people you chat with"),
    );
    const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => new Date() });
    const limited = createStartCall({
      store: { ...store, start: () => Promise.reject(new StoreRefusal("RING_LIMIT")) },
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
    });
    await expect(limited({ callerId: "a", conversationId: "ab", type: "audio" })).rejects.toEqual(
      new RateLimitedError("You've called them a lot this hour. Try again later"),
    );
  });

  it("calling someone blocked either way is 403", async () => {
    const store = createMemoryCallStore({
      members: { ab: ["a", "b"] },
      now: () => new Date(),
      canContact: () => false,
    });
    const start = createStartCall({
      store,
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
    });
    await expect(start({ callerId: "a", conversationId: "ab", type: "audio" })).rejects.toEqual(
      new ForbiddenError("You can't call this person"),
    );
  });
});
