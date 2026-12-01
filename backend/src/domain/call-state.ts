/** How long a call rings before it counts as missed. */
export const RING_MS = 45_000;
/** How long an accepted call waits for both people to join before it counts as missed. */
export const CONNECT_MS = 30_000;
/** Calls one person may start to the same person per hour (busy ones included). */
export const RING_LIMIT_PER_HOUR = 5;
/** Longest a call may run; past it the sweep ends it (apps that died without hanging up). */
export const MAX_CALL_MS = 4 * 60 * 60 * 1000;

export type CallState =
  "ringing" | "accepted" | "declined" | "busy" | "missed" | "cancelled" | "ended";

export type CallAction = "answer" | "decline" | "cancel" | "expire" | "join" | "end";

/** Why an action was refused. Each maps to one client error in the calls feature. */
export type CallRejection =
  | "NOT_A_PARTICIPANT"
  | "WRONG_PARTICIPANT"
  | "CALL_ENDED"
  | "NOT_RINGING"
  | "NOT_ACCEPTED"
  | "RING_EXPIRED"
  | "TOO_EARLY";

/** The fields of a call the state machine reads. */
export interface CallRecord {
  state: CallState;
  callerId: string;
  calleeId: string;
  ringExpiresAt: Date;
  answeredAt: Date | null;
  callerJoinedAt: Date | null;
  calleeJoinedAt: Date | null;
}

/** The columns a transition sets. */
interface CallPatch {
  answeredAt?: Date;
  callerJoinedAt?: Date;
  calleeJoinedAt?: Date;
  endedAt?: Date;
  seconds?: number;
}

export type CallTransition =
  { ok: true; state: CallState; patch: CallPatch } | { ok: false; reason: CallRejection };

const TERMINAL: ReadonlySet<CallState> = new Set([
  "declined",
  "busy",
  "missed",
  "cancelled",
  "ended",
]);

export const isTerminal = (state: CallState): boolean => TERMINAL.has(state);

const refuse = (reason: CallRejection): CallTransition => ({ ok: false, reason });
const move = (state: CallState, patch: CallPatch = {}): CallTransition => ({
  ok: true,
  state,
  patch,
});
const finish = (state: CallState, now: Date, seconds = 0): CallTransition =>
  move(state, { endedAt: now, seconds });

/**
 * The one place that decides what an action does to a call. Pure: callers persist the result
 * only if the call is still in the state they read (first writer wins).
 * `actorId` is null for the system (the sweep, or LiveKit saying the room emptied), which may
 * only expire or end calls.
 */
export function transition(
  call: CallRecord,
  action: CallAction,
  actorId: string | null,
  now: Date,
): CallTransition {
  const isCaller = actorId === call.callerId;
  const isCallee = actorId === call.calleeId;
  const system = actorId === null && (action === "expire" || action === "end");
  if (!isCaller && !isCallee && !system) {
    return refuse("NOT_A_PARTICIPANT");
  }
  if (isTerminal(call.state)) return refuse("CALL_ENDED");

  const ringing = call.state === "ringing";
  const ringOver = now.getTime() >= call.ringExpiresAt.getTime();

  switch (action) {
    case "answer":
      if (!isCallee) return refuse("WRONG_PARTICIPANT");
      if (!ringing) return refuse("NOT_RINGING");
      return ringOver ? refuse("RING_EXPIRED") : move("accepted", { answeredAt: now });
    case "decline":
      if (!isCallee) return refuse("WRONG_PARTICIPANT");
      if (!ringing) return refuse("NOT_RINGING");
      return ringOver ? refuse("RING_EXPIRED") : finish("declined", now);
    case "cancel":
      if (!isCaller) return refuse("WRONG_PARTICIPANT");
      return ringing ? finish("cancelled", now) : refuse("NOT_RINGING");
    case "expire":
      return expire(call, now, ringOver);
    case "join":
      return join(call, isCaller, now);
    case "end": {
      if (ringing || !call.answeredAt) return refuse("NOT_ACCEPTED");
      return finish("ended", now, Math.round((now.getTime() - call.answeredAt.getTime()) / 1000));
    }
  }
}

function expire(call: CallRecord, now: Date, ringOver: boolean): CallTransition {
  if (call.state === "ringing") return ringOver ? finish("missed", now) : refuse("TOO_EARLY");
  if (call.answeredAt === null) return refuse("TOO_EARLY");
  const sinceAnswer = now.getTime() - call.answeredAt.getTime();
  const bothJoined = call.callerJoinedAt !== null && call.calleeJoinedAt !== null;
  if (!bothJoined && sinceAnswer >= CONNECT_MS) return finish("missed", now);
  if (sinceAnswer >= MAX_CALL_MS) return finish("ended", now, Math.round(sinceAnswer / 1000));
  return refuse("TOO_EARLY");
}

function join(call: CallRecord, isCaller: boolean, now: Date): CallTransition {
  if (!isCaller && call.state !== "accepted") return refuse("NOT_ACCEPTED");
  const field = isCaller ? "callerJoinedAt" : "calleeJoinedAt";
  return move(call.state, call[field] ? {} : { [field]: now });
}
