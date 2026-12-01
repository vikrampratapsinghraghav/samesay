import type { PublicCall } from "@samesay/contracts";
import type { StoredCall } from "../../data/call-store.js";
import type { CallRecord, CallRejection } from "../../domain/call-state.js";
import {
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  type AppError,
} from "../../errors/app-error.js";
import type { RingTarget } from "../../services/ringer.js";

export const toCallRecord = (c: StoredCall): CallRecord => ({
  state: c.state,
  callerId: c.callerId,
  calleeId: c.calleeId,
  ringExpiresAt: c.ringExpiresAt,
  answeredAt: c.answeredAt,
  callerJoinedAt: c.callerJoinedAt,
  calleeJoinedAt: c.calleeJoinedAt,
});

export const isParticipant = (c: StoredCall, userId: string): boolean =>
  c.callerId === userId || c.calleeId === userId;

export const ringTarget = (c: StoredCall): RingTarget => ({
  callId: c.id,
  code: c.code,
  type: c.type,
  callerId: c.callerId,
  calleeId: c.calleeId,
  ringExpiresAt: c.ringExpiresAt,
});

const iso = (d: Date | null): string | null => d?.toISOString() ?? null;

/** What apps see of a call: the shared `PublicCall` shape from @samesay/contracts. */
export function toPublicCall(c: StoredCall): PublicCall {
  return {
    id: c.id,
    code: c.code,
    conversationId: c.conversationId,
    callerId: c.callerId,
    calleeId: c.calleeId,
    type: c.type,
    state: c.state,
    createdAt: c.createdAt.toISOString(),
    ringExpiresAt: c.ringExpiresAt.toISOString(),
    answeredAt: iso(c.answeredAt),
    callerJoinedAt: iso(c.callerJoinedAt),
    calleeJoinedAt: iso(c.calleeJoinedAt),
    endedAt: iso(c.endedAt),
    seconds: c.seconds,
  };
}

const ERRORS: Record<CallRejection, () => AppError> = {
  // Not in the call: answer as if it didn't exist, so call ids can't be probed.
  NOT_A_PARTICIPANT: () => new NotFoundError("Call not found"),
  WRONG_PARTICIPANT: () => new ForbiddenError("Only the other person can do that"),
  CALL_ENDED: () => new GoneError("This call has ended"),
  RING_EXPIRED: () => new GoneError("This call has ended"),
  NOT_RINGING: () => new ConflictError("This call is no longer ringing"),
  NOT_ACCEPTED: () => new ConflictError("This call hasn't been answered yet"),
  TOO_EARLY: () => new ConflictError("This call is still going"),
};

export const refusalError = (reason: CallRejection): AppError => ERRORS[reason]();
