import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { ConflictError, ForbiddenError, GoneError, NotFoundError } from "../../errors/app-error.js";
import { createLogger } from "../../lib/logger.js";
import type { Ringer, RingTarget } from "../../domain/ringer.js";
import { createActOnCall } from "./act-on-call.js";

const T0 = new Date("2026-12-01T12:00:00Z");

function setup() {
  let clock = T0;
  const stops: { call: RingTarget; exceptDevice?: string }[] = [];
  const ringer: Ringer = {
    ring: () => Promise.resolve(),
    stop: (call, options) => {
      stops.push({
        call,
        ...(options?.exceptDevice ? { exceptDevice: options.exceptDevice } : {}),
      });
      return Promise.resolve();
    },
  };
  const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => clock });
  const act = createActOnCall({ store, ringer, now: () => clock });
  const ring = () =>
    store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
  const at = (seconds: number) => {
    clock = new Date(T0.getTime() + seconds * 1000);
  };
  return { act, store, ring, stops, at };
}

describe("act on a call", () => {
  it("answering accepts the call and stops ringing on the callee's other devices", async () => {
    const { act, ring, stops, at } = setup();
    const call = await ring();
    at(5);
    const answered = await act({
      actorId: "b",
      callId: call.id,
      action: "answer",
      device: "iphone",
    });
    expect(answered).toMatchObject({ state: "accepted" });
    expect(answered.answeredAt).toEqual(new Date("2026-12-01T12:00:05Z"));
    expect(stops).toHaveLength(1);
    expect(stops[0]?.call.callId).toBe(call.id);
    expect(stops[0]?.exceptDevice).toBe("iphone");
  });

  it("answering starts the translator once", async () => {
    let clock = T0;
    const started: string[] = [];
    const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => clock });
    const act = createActOnCall({
      store,
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
      now: () => clock,
      onAccepted: (call) => {
        started.push(call.id);
        return Promise.resolve();
      },
    });
    const call = await store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
    clock = new Date(T0.getTime() + 5000);
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    await act({ actorId: "a", callId: call.id, action: "end" });
    expect(started).toEqual([call.id]);
  });

  it("logs each change with ids and states only", async () => {
    let clock = T0;
    const lines: Record<string, unknown>[] = [];
    const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => clock });
    const act = createActOnCall({
      store,
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
      now: () => clock,
      logger: createLogger({
        level: "info",
        write: (l) => lines.push(JSON.parse(l) as Record<string, unknown>),
      }),
    });
    const call = await store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    clock = new Date(T0.getTime() + 61_000);
    await act({ actorId: "a", callId: call.id, action: "end" });
    expect(
      lines.map(({ msg, action, from, to, seconds }) => ({ msg, action, from, to, seconds })),
    ).toEqual([
      {
        msg: "call state changed",
        action: "answer",
        from: "ringing",
        to: "accepted",
        seconds: undefined,
      },
      { msg: "call state changed", action: "end", from: "accepted", to: "ended", seconds: 61 },
    ]);
    expect(JSON.stringify(lines)).not.toContain("iphone");
  });

  it("a finished call closes its room once", async () => {
    const closed: string[] = [];
    const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => T0 });
    const act = createActOnCall({
      store,
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
      now: () => T0,
      onFinished: (call) => {
        closed.push(call.code);
        return Promise.resolve();
      },
    });
    const call = await store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    expect(closed).toEqual([]);
    await act({ actorId: "a", callId: call.id, action: "end" });
    expect(closed).toEqual(["c-aaaaaaaaaaaa"]);
  });

  it("an answer that loses to the caller's cancel is told the call ended (410), not 'answered elsewhere'", async () => {
    const real = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => T0 });
    const call = await real.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
    // The caller cancels between the answer reading the call and saving it.
    const racing = {
      ...real,
      updateIfState: async (...args: Parameters<typeof real.updateIfState>) => {
        await real.updateIfState(call.id, "ringing", {
          state: "cancelled",
          endedAt: T0,
          seconds: 0,
        });
        return real.updateIfState(...args);
      },
    };
    const act = createActOnCall({
      store: racing,
      ringer: { ring: () => Promise.resolve(), stop: () => Promise.resolve() },
      now: () => T0,
    });
    await expect(
      act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" }),
    ).rejects.toBeInstanceOf(GoneError);
  });

  it("a second device answering gets 409 and the first answer stands", async () => {
    const { act, ring, store } = setup();
    const call = await ring();
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    await expect(
      act({ actorId: "b", callId: call.id, action: "answer", device: "ipad" }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await store.find(call.id))?.state).toBe("accepted");
  });

  it("two devices answering at the same instant: exactly one wins", async () => {
    const { act, ring } = setup();
    const call = await ring();
    const results = await Promise.allSettled([
      act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" }),
      act({ actorId: "b", callId: call.id, action: "answer", device: "ipad" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });

  it("answering after 45 seconds is refused and the call is recorded as missed", async () => {
    const { act, ring, store, stops, at } = setup();
    const call = await ring();
    at(46);
    await expect(
      act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" }),
    ).rejects.toBeInstanceOf(GoneError);
    expect((await store.find(call.id))?.state).toBe("missed");
    expect(stops).toHaveLength(1);
  });

  it("decline and cancel end a ringing call and stop all ringing", async () => {
    const declined = setup();
    const c1 = await declined.ring();
    expect(await declined.act({ actorId: "b", callId: c1.id, action: "decline" })).toMatchObject({
      state: "declined",
    });
    expect(declined.stops).toHaveLength(1);
    expect(declined.stops[0]).not.toHaveProperty("exceptDevice");

    // The phone that declined already ended its call; a stop push would flash a ghost call there.
    const fromPhone = setup();
    const c3 = await fromPhone.ring();
    await fromPhone.act({ actorId: "b", callId: c3.id, action: "decline", device: "iphone" });
    expect(fromPhone.stops[0]?.exceptDevice).toBe("iphone");

    const cancelled = setup();
    const c2 = await cancelled.ring();
    expect(await cancelled.act({ actorId: "a", callId: c2.id, action: "cancel" })).toMatchObject({
      state: "cancelled",
    });
  });

  it("ending an accepted call saves its length; nothing left to stop", async () => {
    const { act, ring, stops, at } = setup();
    const call = await ring();
    at(5);
    await act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    at(130);
    const ended = await act({ actorId: "a", callId: call.id, action: "end" });
    expect(ended).toMatchObject({ state: "ended", seconds: 125 });
    expect(stops).toHaveLength(1);
  });

  it("someone outside the call gets 404, the wrong person 403", async () => {
    const { act, ring } = setup();
    const call = await ring();
    await expect(act({ actorId: "z", callId: call.id, action: "decline" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(
      act({ actorId: "a", callId: call.id, action: "answer", device: "x" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("an unknown call is 404", async () => {
    const { act } = setup();
    await expect(act({ actorId: "a", callId: "nope", action: "end" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("the system can expire a rang-out call", async () => {
    const { act, ring, at } = setup();
    const call = await ring();
    at(45);
    expect(await act({ actorId: null, callId: call.id, action: "expire" })).toMatchObject({
      state: "missed",
    });
  });

  it("anything on a finished call is 410", async () => {
    const { act, ring } = setup();
    const call = await ring();
    await act({ actorId: "b", callId: call.id, action: "decline" });
    await expect(act({ actorId: "a", callId: call.id, action: "cancel" })).rejects.toBeInstanceOf(
      GoneError,
    );
  });
});
