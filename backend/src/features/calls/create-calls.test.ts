import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../../errors/app-error.js";
import { createInMemoryCalls } from "./create-calls.js";

describe("calls wired together", () => {
  it("a whole call works end to end in memory", async () => {
    const calls = createInMemoryCalls({
      members: { ab: ["a", "b"] },
      tokens: { forCall: () => Promise.resolve({ token: "t", url: "wss://lk" }) },
    });
    const { call } = await calls.start({ callerId: "a", conversationId: "ab", type: "audio" });
    await calls.act({ actorId: "b", callId: call.id, action: "answer", device: "iphone" });
    await expect(calls.join({ actorId: "b", callId: call.id, device: "iphone" })).resolves.toEqual({
      token: "t",
      url: "wss://lk",
    });
    expect((await calls.act({ actorId: "a", callId: call.id, action: "end" })).state).toBe("ended");
    expect(await calls.sweep()).toEqual({ expired: 0 });
  });

  it("without LiveKit tokens, joining is refused (503)", async () => {
    const calls = createInMemoryCalls({ members: { ab: ["a", "b"] } });
    const { call } = await calls.start({ callerId: "a", conversationId: "ab", type: "audio" });
    await expect(calls.join({ actorId: "a", callId: call.id, device: "x" })).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
