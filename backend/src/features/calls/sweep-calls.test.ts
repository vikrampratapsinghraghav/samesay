import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { createActOnCall } from "./act-on-call.js";
import { createSweepCalls } from "./sweep-calls.js";
import { ConflictError, ServiceUnavailableError } from "../../errors/app-error.js";
import { createLogger } from "../../lib/logger.js";

const T0 = new Date("2026-12-01T12:00:00Z");

describe("missed-call sweep", () => {
  it("expires calls that rang out or were never joined, and leaves live ones", async () => {
    let clock = T0;
    const now = () => clock;
    const store = createMemoryCallStore({
      members: { ab: ["a", "b"], cd: ["c", "d"], ef: ["e", "f"] },
      now,
    });
    const stopped: string[] = [];
    const ringer = {
      ring: () => Promise.resolve(),
      stop: (call: { callId: string }) => {
        stopped.push(call.callId);
        return Promise.resolve();
      },
    };
    const act = createActOnCall({ store, ringer, now });
    const sweep = createSweepCalls({ store, act, now });
    const start = (callerId: string, conversationId: string, code: string) =>
      store.start({ callerId, conversationId, type: "audio", code, ringSeconds: 45, ringLimit: 5 });

    const rangOut = await start("a", "ab", "c-aaaaaaaaaaaa");
    const neverJoined = await start("c", "cd", "c-cccccccccccc");
    await store.updateIfState(neverJoined.id, "ringing", { state: "accepted", answeredAt: T0 });
    const live = await start("e", "ef", "c-eeeeeeeeeeee");
    await store.updateIfState(live.id, "ringing", {
      state: "accepted",
      answeredAt: T0,
      callerJoinedAt: T0,
      calleeJoinedAt: T0,
    });

    clock = new Date(T0.getTime() + 46_000);
    expect(await sweep()).toEqual({ expired: 2, failed: 0 });
    expect((await store.find(rangOut.id))?.state).toBe("missed");
    expect((await store.find(neverJoined.id))?.state).toBe("missed");
    expect((await store.find(live.id))?.state).toBe("accepted");
    expect(stopped).toEqual([rangOut.id]);
    expect(await sweep()).toEqual({ expired: 0, failed: 0 });

    // A call whose apps died without hanging up is ended after 4 hours.
    clock = new Date(T0.getTime() + 4 * 60 * 60 * 1000);
    expect(await sweep()).toEqual({ expired: 1, failed: 0 });
    expect((await store.find(live.id))?.state).toBe("ended");
  });

  it("an outage on one call is logged, counted, and the sweep goes on to the next", async () => {
    const clock = new Date(T0.getTime() + 60_000);
    const store = createMemoryCallStore({
      members: { ab: ["a", "b"], cd: ["c", "d"] },
      now: () => T0,
    });
    const first = await store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
    await store.start({
      callerId: "c",
      conversationId: "cd",
      type: "audio",
      code: "c-cccccccccccc",
      ringSeconds: 45,
      ringLimit: 5,
    });
    const logs: Record<string, unknown>[] = [];
    const sweep = createSweepCalls({
      store,
      now: () => clock,
      act: ({ callId }) =>
        callId === first.id
          ? Promise.reject(new ServiceUnavailableError())
          : Promise.resolve(first),
      logger: createLogger({
        level: "error",
        write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
      }),
    });
    expect(await sweep()).toEqual({ expired: 1, failed: 1 });
    expect(logs[0]).toMatchObject({ msg: "sweep could not settle a call", callId: first.id });
  });
  it("a call someone else settled meanwhile is skipped, not counted as a failure", async () => {
    const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => T0 });
    await store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 0,
      ringLimit: 5,
    });
    const sweep = createSweepCalls({
      store,
      act: () => Promise.reject(new ConflictError("This call is no longer ringing")),
      now: () => new Date(T0.getTime() + 1000),
    });
    expect(await sweep()).toEqual({ expired: 0, failed: 0 });
  });
});
