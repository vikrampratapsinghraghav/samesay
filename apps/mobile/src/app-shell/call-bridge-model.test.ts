import type { PublicCall } from "@samesay/contracts";
import { answerFailure, callKitUpdate, endActionFor } from "./call-bridge-model.ts";

const ME = "11111111-1111-4111-8111-111111111111";
const THEM = "22222222-2222-4222-8222-222222222222";

function call(state: PublicCall["state"], callerId = THEM): PublicCall {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    code: "c",
    conversationId: "44444444-4444-4444-8444-444444444444",
    callerId,
    calleeId: callerId === ME ? THEM : ME,
    type: "audio",
    state,
    createdAt: "2026-12-10T10:00:00.000Z",
    ringExpiresAt: "2026-12-10T10:00:30.000Z",
    answeredAt: null,
    callerJoinedAt: null,
    calleeJoinedAt: null,
    endedAt: null,
    seconds: null,
  };
}

describe("endActionFor", () => {
  it("declines, cancels or ends by state", () => {
    expect(endActionFor(call("ringing"), ME)).toBe("decline");
    expect(endActionFor(call("ringing", ME), ME)).toBe("cancel");
    expect(endActionFor(call("accepted"), ME)).toBe("end");
    expect(endActionFor(call("ended"), ME)).toBeNull();
  });
});

describe("callKitUpdate", () => {
  it("rings incoming calls only", () => {
    expect(callKitUpdate(call("ringing"), ME, false)).toEqual({ kind: "ring" });
    expect(callKitUpdate(call("ringing", ME), ME, false)).toBeNull();
  });

  it("connects your outgoing call, and stops one answered on your other phone", () => {
    expect(callKitUpdate(call("accepted", ME), ME, false)).toEqual({ kind: "connected" });
    expect(callKitUpdate(call("accepted"), ME, true)).toBeNull();
    expect(callKitUpdate(call("accepted"), ME, false)).toEqual({
      kind: "ended",
      reason: "answered-elsewhere",
    });
  });

  it("ends finished calls", () => {
    expect(callKitUpdate(call("missed"), ME, false)).toEqual({
      kind: "ended",
      reason: "unanswered",
    });
    expect(callKitUpdate(call("declined", ME), ME, false)).toEqual({
      kind: "ended",
      reason: "remote",
    });
  });
});

describe("answerFailure", () => {
  it("names why answering failed", () => {
    expect(answerFailure(409)).toBe("answered-elsewhere");
    expect(answerFailure(410)).toBe("remote");
    expect(answerFailure(null)).toBe("failed");
  });
});
