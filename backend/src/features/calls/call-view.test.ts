import { publicCallSchema } from "@samesay/contracts";
import { describe, expect, it } from "vitest";
import type { StoredCall } from "../../data/call-store.js";
import { ConflictError, ForbiddenError, GoneError, NotFoundError } from "../../errors/app-error.js";
import {
  isParticipant,
  refusalError,
  ringTarget,
  toCallRecord,
  toPublicCall,
} from "./call-view.js";

const T = new Date("2026-12-01T12:00:00Z");
const CALL: StoredCall = {
  id: "id1",
  code: "c-abcdefghjkmn",
  conversationId: "conv1",
  callerId: "a",
  calleeId: "b",
  type: "video",
  state: "accepted",
  createdAt: T,
  ringExpiresAt: new Date("2026-12-01T12:00:45Z"),
  answeredAt: T,
  callerJoinedAt: null,
  calleeJoinedAt: null,
  endedAt: null,
  seconds: null,
};

describe("call view", () => {
  it("gives the call rules only the fields they read", () => {
    expect(toCallRecord(CALL)).toEqual({
      state: "accepted",
      callerId: "a",
      calleeId: "b",
      ringExpiresAt: CALL.ringExpiresAt,
      answeredAt: T,
      callerJoinedAt: null,
      calleeJoinedAt: null,
    });
  });

  it("shows apps dates as ISO strings", () => {
    const view = toPublicCall(CALL);
    expect(view).toMatchObject({
      id: "id1",
      type: "video",
      state: "accepted",
      ringExpiresAt: "2026-12-01T12:00:45.000Z",
      answeredAt: "2026-12-01T12:00:00.000Z",
      endedAt: null,
    });
  });

  it("matches the shared public call contract", () => {
    const real = {
      ...CALL,
      id: "9b2c1f4e-0000-4000-8000-000000000001",
      conversationId: "9b2c1f4e-0000-4000-8000-0000000000c1",
      callerId: "9b2c1f4e-0000-4000-8000-0000000000a1",
      calleeId: "9b2c1f4e-0000-4000-8000-0000000000b1",
    };
    expect(publicCallSchema.safeParse(toPublicCall(real)).success).toBe(true);
  });

  it("knows who is in the call", () => {
    expect(isParticipant(CALL, "a")).toBe(true);
    expect(isParticipant(CALL, "b")).toBe(true);
    expect(isParticipant(CALL, "z")).toBe(false);
  });

  it("turns each refusal into the right client error", () => {
    expect(refusalError("NOT_A_PARTICIPANT")).toBeInstanceOf(NotFoundError);
    expect(refusalError("WRONG_PARTICIPANT")).toBeInstanceOf(ForbiddenError);
    expect(refusalError("CALL_ENDED")).toBeInstanceOf(GoneError);
    expect(refusalError("RING_EXPIRED")).toBeInstanceOf(GoneError);
    for (const r of ["NOT_RINGING", "NOT_ACCEPTED", "TOO_EARLY"] as const) {
      expect(refusalError(r)).toBeInstanceOf(ConflictError);
    }
  });

  it("builds what a ring push needs", () => {
    expect(ringTarget(CALL)).toEqual({
      callId: "id1",
      code: "c-abcdefghjkmn",
      type: "video",
      callerId: "a",
      calleeId: "b",
      ringExpiresAt: CALL.ringExpiresAt,
    });
  });
});
