import { describe, expect, it } from "vitest";
import {
  CONNECT_MS,
  MAX_CALL_MS,
  RING_MS,
  isTerminal,
  transition,
  type CallRecord,
} from "./call-state.js";

const CALLER = "caller-1";
const CALLEE = "callee-1";
const T0 = new Date("2026-12-01T12:00:00.000Z");
const at = (ms: number): Date => new Date(T0.getTime() + ms);

function call(overrides: Partial<CallRecord> = {}): CallRecord {
  return {
    state: "ringing",
    callerId: CALLER,
    calleeId: CALLEE,
    ringExpiresAt: at(RING_MS),
    answeredAt: null,
    callerJoinedAt: null,
    calleeJoinedAt: null,
    ...overrides,
  };
}

const accepted = (overrides: Partial<CallRecord> = {}): CallRecord =>
  call({ state: "accepted", answeredAt: at(5_000), ...overrides });

describe("call state machine", () => {
  it("rings for 45 seconds and gives a joined call 30 seconds to connect", () => {
    expect(RING_MS).toBe(45_000);
    expect(CONNECT_MS).toBe(30_000);
  });

  describe("answer", () => {
    it("the callee answering a ringing call accepts it and records when", () => {
      expect(transition(call(), "answer", CALLEE, at(5_000))).toEqual({
        ok: true,
        state: "accepted",
        patch: { answeredAt: at(5_000) },
      });
    });

    it("the caller can't answer their own call", () => {
      expect(transition(call(), "answer", CALLER, at(5_000))).toEqual({
        ok: false,
        reason: "WRONG_PARTICIPANT",
      });
    });

    it("answering once the 45 seconds are up is refused, never a 0-second call", () => {
      expect(transition(call(), "answer", CALLEE, at(RING_MS))).toEqual({
        ok: false,
        reason: "RING_EXPIRED",
      });
    });

    it("a second answer (another device) is refused because it's no longer ringing", () => {
      expect(transition(accepted(), "answer", CALLEE, at(6_000))).toEqual({
        ok: false,
        reason: "NOT_RINGING",
      });
    });
  });

  describe("decline and cancel", () => {
    it("the callee declining ends it as declined", () => {
      expect(transition(call(), "decline", CALLEE, at(3_000))).toEqual({
        ok: true,
        state: "declined",
        patch: { endedAt: at(3_000), seconds: 0 },
      });
    });

    it("the caller can't decline", () => {
      expect(transition(call(), "decline", CALLER, at(3_000))).toMatchObject({
        reason: "WRONG_PARTICIPANT",
      });
    });

    it("declining after the ring time is refused", () => {
      expect(transition(call(), "decline", CALLEE, at(RING_MS + 1))).toMatchObject({
        reason: "RING_EXPIRED",
      });
    });

    it("the caller hanging up before an answer cancels it", () => {
      expect(transition(call(), "cancel", CALLER, at(10_000))).toEqual({
        ok: true,
        state: "cancelled",
        patch: { endedAt: at(10_000), seconds: 0 },
      });
    });

    it("the callee can't cancel, and an accepted call can't be cancelled", () => {
      expect(transition(call(), "cancel", CALLEE, at(1_000))).toMatchObject({
        reason: "WRONG_PARTICIPANT",
      });
      expect(transition(accepted(), "cancel", CALLER, at(9_000))).toMatchObject({
        reason: "NOT_RINGING",
      });
    });
  });

  describe("expire", () => {
    it("a ringing call becomes missed once the ring time is up, by anyone or the system", () => {
      const missed = { ok: true, state: "missed", patch: { endedAt: at(RING_MS), seconds: 0 } };
      expect(transition(call(), "expire", null, at(RING_MS))).toEqual(missed);
      expect(transition(call(), "expire", CALLER, at(RING_MS))).toEqual(missed);
    });

    it("expiring a call that still has ring time left is refused", () => {
      expect(transition(call(), "expire", null, at(RING_MS - 1))).toEqual({
        ok: false,
        reason: "TOO_EARLY",
      });
    });

    it("an accepted call nobody fully joined within 30 seconds becomes missed", () => {
      const lonely = accepted({ callerJoinedAt: at(1_000) });
      expect(transition(lonely, "expire", null, at(5_000 + CONNECT_MS))).toEqual({
        ok: true,
        state: "missed",
        patch: { endedAt: at(5_000 + CONNECT_MS), seconds: 0 },
      });
    });

    it("an accepted call is not expired early, nor once both people joined", () => {
      expect(transition(accepted(), "expire", null, at(5_000 + CONNECT_MS - 1))).toMatchObject({
        reason: "TOO_EARLY",
      });
      const both = accepted({ callerJoinedAt: at(1_000), calleeJoinedAt: at(6_000) });
      expect(transition(both, "expire", null, at(5_000 + CONNECT_MS * 10))).toMatchObject({
        reason: "TOO_EARLY",
      });
    });
  });

  describe("join", () => {
    it("the caller may join while it rings, so they're ready when it's answered", () => {
      expect(transition(call(), "join", CALLER, at(1_000))).toEqual({
        ok: true,
        state: "ringing",
        patch: { callerJoinedAt: at(1_000) },
      });
    });

    it("the callee may join only once they've accepted", () => {
      expect(transition(call(), "join", CALLEE, at(1_000))).toEqual({
        ok: false,
        reason: "NOT_ACCEPTED",
      });
      expect(transition(accepted(), "join", CALLEE, at(6_000))).toEqual({
        ok: true,
        state: "accepted",
        patch: { calleeJoinedAt: at(6_000) },
      });
    });

    it("joining again (a reconnect) keeps the first join time", () => {
      const joined = accepted({ calleeJoinedAt: at(6_000) });
      expect(transition(joined, "join", CALLEE, at(20_000))).toEqual({
        ok: true,
        state: "accepted",
        patch: {},
      });
    });
  });

  describe("end", () => {
    it("either person hanging up an accepted call ends it with its length from the answer", () => {
      const live = accepted({ callerJoinedAt: at(1_000), calleeJoinedAt: at(6_000) });
      const ended = {
        ok: true,
        state: "ended",
        patch: { endedAt: at(5_000 + 125_400), seconds: 125 },
      };
      expect(transition(live, "end", CALLER, at(5_000 + 125_400))).toEqual(ended);
      expect(transition(live, "end", CALLEE, at(5_000 + 125_400))).toEqual(ended);
    });

    it("hanging up a ringing call is a cancel or a decline, not an end", () => {
      expect(transition(call(), "end", CALLER, at(1_000))).toMatchObject({
        reason: "NOT_ACCEPTED",
      });
    });
  });

  it("someone who isn't in the call can't do anything to it", () => {
    for (const action of ["answer", "decline", "cancel", "expire", "join", "end"] as const) {
      expect(transition(call(), action, "stranger", at(1_000))).toEqual({
        ok: false,
        reason: "NOT_A_PARTICIPANT",
      });
    }
  });

  it("only expire and end may come from the system (no person)", () => {
    expect(transition(call(), "answer", null, at(1_000))).toMatchObject({
      reason: "NOT_A_PARTICIPANT",
    });
    expect(transition(call(), "cancel", null, at(1_000))).toMatchObject({
      reason: "NOT_A_PARTICIPANT",
    });
  });

  it("the system ends a call whose room emptied (both apps gone)", () => {
    const live = accepted({ callerJoinedAt: at(1_000), calleeJoinedAt: at(6_000) });
    expect(transition(live, "end", null, at(65_000))).toEqual({
      ok: true,
      state: "ended",
      patch: { endedAt: at(65_000), seconds: 60 },
    });
  });

  it("a call still going after 4 hours is ended (not missed) with its length", () => {
    expect(MAX_CALL_MS).toBe(4 * 60 * 60 * 1000);
    const live = accepted({ callerJoinedAt: at(1_000), calleeJoinedAt: at(6_000) });
    expect(transition(live, "expire", null, at(5_000 + MAX_CALL_MS - 1))).toMatchObject({
      reason: "TOO_EARLY",
    });
    expect(transition(live, "expire", null, at(5_000 + MAX_CALL_MS))).toEqual({
      ok: true,
      state: "ended",
      patch: { endedAt: at(5_000 + MAX_CALL_MS), seconds: MAX_CALL_MS / 1000 },
    });
  });

  it("every action on a finished call is refused as ended", () => {
    for (const state of ["declined", "busy", "missed", "cancelled", "ended"] as const) {
      expect(isTerminal(state)).toBe(true);
      for (const action of ["answer", "decline", "cancel", "expire", "join", "end"] as const) {
        expect(transition(call({ state }), action, CALLEE, at(1_000))).toEqual({
          ok: false,
          reason: "CALL_ENDED",
        });
      }
    }
    expect(isTerminal("ringing")).toBe(false);
    expect(isTerminal("accepted")).toBe(false);
  });
});
