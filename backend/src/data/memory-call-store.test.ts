import { describe, expect, it } from "vitest";
import { StoreRefusal } from "./store-refusal.js";
import { createMemoryCallStore } from "./memory-call-store.js";

const T0 = new Date("2026-12-01T12:00:00Z");
const store = () =>
  createMemoryCallStore({
    members: { ab: ["a", "b"], cb: ["c", "b"] },
    now: () => T0,
  });
const start = (
  s: ReturnType<typeof store>,
  callerId: string,
  conversationId: string,
  code: string,
) => s.start({ callerId, conversationId, type: "audio", code, ringSeconds: 45, ringLimit: 5 });

describe("memory call store (same rules as the database)", () => {
  it("rings the other member for 45 seconds", async () => {
    const call = await start(store(), "a", "ab", "c-aaaaaaaaaaaa");
    expect(call).toMatchObject({ state: "ringing", callerId: "a", calleeId: "b" });
    expect(call.ringExpiresAt).toEqual(new Date("2026-12-01T12:00:45Z"));
  });

  it("merges two people calling each other at the same moment", async () => {
    const s = store();
    const first = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    const second = await start(s, "b", "ab", "c-bbbbbbbbbbbb");
    expect(second.id).toBe(first.id);
  });

  it("records busy when the other person is in another call", async () => {
    const s = store();
    await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    const busy = await start(s, "c", "cb", "c-cccccccccccc");
    expect(busy).toMatchObject({ state: "busy", seconds: 0, endedAt: T0 });
  });

  it("refuses a caller who isn't in the conversation", async () => {
    await expect(start(store(), "c", "ab", "c-cccccccccccc")).rejects.toEqual(
      new StoreRefusal("NOT_A_MEMBER"),
    );
  });

  it("a 6th ring to the same person within an hour is refused", async () => {
    const s = store();
    for (let i = 0; i < 5; i++) {
      const call = await start(s, "a", "ab", `c-${String(i).repeat(12)}`);
      await s.updateIfState(call.id, "ringing", { state: "cancelled", endedAt: T0, seconds: 0 });
    }
    await expect(start(s, "a", "ab", "c-zzzzzzzzzzzz")).rejects.toEqual(
      new StoreRefusal("RING_LIMIT"),
    );
  });

  it("finds a call by its code", async () => {
    const s = store();
    const call = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    expect((await s.findByCode("c-aaaaaaaaaaaa"))?.id).toBe(call.id);
    expect(await s.findByCode("c-zzzzzzzzzzzz")).toBeNull();
  });

  it("a stale ring the sweep hasn't reached doesn't block a new call", async () => {
    let clock = T0;
    const s = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => clock });
    const first = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    clock = new Date(T0.getTime() + 60_000);
    const second = await start(s, "a", "ab", "c-bbbbbbbbbbbb");
    expect(second.id).not.toBe(first.id);
    expect(second.state).toBe("ringing");
  });

  it("busy calls count toward the hourly limit too", async () => {
    const s = store();
    await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    for (let i = 0; i < 5; i++) {
      const busy = await start(s, "c", "cb", `c-${String(i).repeat(12)}`);
      expect(busy.state).toBe("busy");
    }
    await expect(start(s, "c", "cb", "c-zzzzzzzzzzzz")).rejects.toEqual(
      new StoreRefusal("RING_LIMIT"),
    );
  });

  it("first writer wins", async () => {
    const s = store();
    const call = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    expect(await s.updateIfState(call.id, "ringing", { state: "accepted" })).toMatchObject({
      state: "accepted",
    });
    expect(await s.updateIfState(call.id, "ringing", { state: "declined" })).toBeNull();
  });

  it("lists rang-out and never-joined calls only", async () => {
    const s = store();
    const call = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    const cut = (notJoined: Date, started = new Date(0)) => ({
      notJoinedBefore: notJoined,
      startedBefore: started,
    });
    expect(await s.listOverdue(new Date("2026-12-01T12:00:44Z"), cut(T0))).toEqual([]);
    expect(await s.listOverdue(new Date("2026-12-01T12:00:45Z"), cut(T0))).toHaveLength(1);
    await s.updateIfState(call.id, "ringing", { state: "accepted", answeredAt: T0 });
    expect(await s.listOverdue(new Date("2026-12-01T12:01:00Z"), cut(T0))).toHaveLength(1);
    await s.updateIfState(call.id, "accepted", { callerJoinedAt: T0, calleeJoinedAt: T0 });
    expect(await s.listOverdue(new Date("2026-12-01T12:01:00Z"), cut(T0))).toEqual([]);
    // Joined, but going on too long.
    expect(await s.listOverdue(new Date("2026-12-01T16:00:00Z"), cut(T0, T0))).toHaveLength(1);
  });
  it("lists a person's calls from every chat, caller or callee, newest first", async () => {
    let clock = T0;
    const s = createMemoryCallStore({
      members: { ab: ["a", "b"], cb: ["c", "b"], ac: ["a", "c"] },
      now: () => clock,
    });
    const settle = async (id: string) => {
      await s.updateIfState(id, "ringing", { state: "missed", endedAt: clock });
    };
    const first = await start(s, "a", "ab", "c-aaaaaaaaaaaa");
    await settle(first.id);
    clock = new Date(T0.getTime() + 60_000);
    const second = await start(s, "c", "cb", "c-cccccccccccc");
    await settle(second.id);
    clock = new Date(T0.getTime() + 120_000);
    await start(s, "a", "ac", "c-dddddddddddd");

    const forB = await s.listForUser("b", { limit: 10 });
    expect(forB.map((c) => c.code)).toEqual(["c-cccccccccccc", "c-aaaaaaaaaaaa"]);
    const older = await s.listForUser("b", { before: second.createdAt, limit: 10 });
    expect(older.map((c) => c.code)).toEqual(["c-aaaaaaaaaaaa"]);
  });
});
