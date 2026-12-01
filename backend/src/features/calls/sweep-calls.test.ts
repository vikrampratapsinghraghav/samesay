import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { createActOnCall } from "./act-on-call.js";
import { createSweepCalls } from "./sweep-calls.js";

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
      store.start({ callerId, conversationId, type: "audio", code, ringSeconds: 45 });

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
    expect(await sweep()).toEqual({ expired: 2 });
    expect((await store.find(rangOut.id))?.state).toBe("missed");
    expect((await store.find(neverJoined.id))?.state).toBe("missed");
    expect((await store.find(live.id))?.state).toBe("accepted");
    expect(stopped).toEqual([rangOut.id]);
    expect(await sweep()).toEqual({ expired: 0 });

    // A call whose apps died without hanging up is ended after 4 hours.
    clock = new Date(T0.getTime() + 4 * 60 * 60 * 1000);
    expect(await sweep()).toEqual({ expired: 1 });
    expect((await store.find(live.id))?.state).toBe("ended");
  });
});
