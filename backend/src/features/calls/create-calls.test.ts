import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../../errors/app-error.js";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { realtimeOnlyRinger } from "../../domain/ringer.js";
import type { CallTokens } from "../../services/livekit-token.js";
import { createCalls } from "./create-calls.js";

function inMemory(tokens?: CallTokens) {
  const now = () => new Date();
  return createCalls({
    store: createMemoryCallStore({ members: { ab: ["a", "b"] }, now }),
    people: () => Promise.resolve([]),
    ringer: realtimeOnlyRinger,
    tokens,
    now,
  });
}

describe("calls wired together", () => {
  it("a whole call works end to end in memory", async () => {
    const calls = inMemory({ forCall: () => Promise.resolve({ token: "t", url: "wss://lk" }) });
    const { call } = await calls.start({ callerId: "a", conversationId: "ab", type: "audio" });
    await calls.act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    await expect(calls.join({ actorId: "b", callId: call.id })).resolves.toEqual({
      token: "t",
      url: "wss://lk",
    });
    expect((await calls.act({ actorId: "a", callId: call.id, action: "end" })).state).toBe("ended");
    expect(await calls.sweep()).toEqual({ expired: 0, failed: 0 });
  });

  it("without LiveKit tokens, joining is refused (503)", async () => {
    const calls = inMemory();
    const { call } = await calls.start({ callerId: "a", conversationId: "ab", type: "audio" });
    await expect(calls.join({ actorId: "a", callId: call.id })).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
