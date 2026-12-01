import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import {
  ConflictError,
  GoneError,
  NotFoundError,
  ServiceUnavailableError,
} from "../../errors/app-error.js";
import type { CallTokens } from "../../services/livekit-token.js";
import { createJoinCall } from "./join-call.js";

const T0 = new Date("2026-12-01T12:00:00Z");

function setup(withTokens = true) {
  const issued: { room: string; identity: string }[] = [];
  const tokens: CallTokens = {
    forCall: (input) => {
      issued.push(input);
      return Promise.resolve({ token: "lk-token", url: "wss://lk" });
    },
  };
  const store = createMemoryCallStore({ members: { ab: ["a", "b"] }, now: () => T0 });
  const join = createJoinCall({ store, tokens: withTokens ? tokens : undefined, now: () => T0 });
  const ring = () =>
    store.start({
      callerId: "a",
      conversationId: "ab",
      type: "audio",
      code: "c-aaaaaaaaaaaa",
      ringSeconds: 45,
      ringLimit: 5,
    });
  return { join, store, ring, issued };
}

describe("join a call", () => {
  it("the caller joins while it rings, and the join time is saved", async () => {
    const { join, store, ring, issued } = setup();
    const call = await ring();
    expect(await join({ actorId: "a", callId: call.id })).toEqual({
      token: "lk-token",
      url: "wss://lk",
    });
    expect(issued).toEqual([{ room: "c-aaaaaaaaaaaa", identity: "a" }]);
    expect((await store.find(call.id))?.callerJoinedAt).toEqual(T0);
  });

  it("the callee can join only after answering", async () => {
    const { join, store, ring } = setup();
    const call = await ring();
    await expect(join({ actorId: "b", callId: call.id })).rejects.toBeInstanceOf(ConflictError);
    await store.updateIfState(call.id, "ringing", { state: "accepted", answeredAt: T0 });
    await expect(join({ actorId: "b", callId: call.id })).resolves.toMatchObject({
      token: "lk-token",
    });
  });

  it("rejoining (a reconnect) gets a fresh token", async () => {
    const { join, ring, issued } = setup();
    const call = await ring();
    await join({ actorId: "a", callId: call.id });
    await join({ actorId: "a", callId: call.id });
    expect(issued).toHaveLength(2);
  });

  it("nobody else can join, and a finished call can't be joined", async () => {
    const { join, store, ring } = setup();
    const call = await ring();
    await expect(join({ actorId: "z", callId: call.id })).rejects.toBeInstanceOf(NotFoundError);
    await store.updateIfState(call.id, "ringing", { state: "cancelled", endedAt: T0, seconds: 0 });
    await expect(join({ actorId: "a", callId: call.id })).rejects.toBeInstanceOf(GoneError);
  });

  it("without LiveKit set up, joining is 503, never a fake token", async () => {
    const { join, ring } = setup(false);
    const call = await ring();
    await expect(join({ actorId: "a", callId: call.id })).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
  it("a call changed at the same moment is retried once, then 409", async () => {
    const { store, ring } = setup();
    const call = await ring();
    let misses = 1;
    const flaky = {
      ...store,
      updateIfState: (...args: Parameters<typeof store.updateIfState>) =>
        misses-- > 0 ? Promise.resolve(null) : store.updateIfState(...args),
    };
    const tokens = { forCall: () => Promise.resolve({ token: "t", url: "wss://lk" }) };
    const join = createJoinCall({ store: flaky, tokens, now: () => T0 });
    await expect(join({ actorId: "a", callId: call.id })).resolves.toMatchObject({ token: "t" });

    const fresh = setup();
    const other = await fresh.ring();
    const lost = createJoinCall({
      store: { ...fresh.store, updateIfState: () => Promise.resolve(null) },
      tokens,
      now: () => T0,
    });
    await expect(lost({ actorId: "a", callId: other.id })).rejects.toBeInstanceOf(ConflictError);
  });
});
