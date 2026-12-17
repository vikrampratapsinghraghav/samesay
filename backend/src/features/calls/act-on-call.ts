import type { CallStore, StoredCall } from "../../data/call-store.js";
import { isTerminal, transition } from "../../domain/call-state.js";
import { ConflictError, GoneError, NotFoundError, type AppError } from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
import type { Ringer } from "../../domain/ringer.js";
import { isParticipant, refusalError, ringTarget, toCallRecord } from "./call-view.js";

type CallActionName = "answer" | "decline" | "cancel" | "end" | "expire";

export interface CallActionInput {
  /** null = the system (missed-call sweep); only "expire" is allowed then. */
  actorId: string | null;
  callId: string;
  action: CallActionName;
  /** The device answering or declining: it gets no stop push, and an answer records it. */
  device?: string;
}

/**
 * Answer, decline, cancel, end or expire a call: the call rules decide, the store saves only if
 * nobody changed the call meanwhile, and ringing stops once a ringing call is settled.
 */
export function createActOnCall({
  store,
  ringer,
  now,
  onAccepted = () => Promise.resolve(),
  onFinished = () => Promise.resolve(),
  logger,
}: {
  store: CallStore;
  ringer: Ringer;
  now: () => Date;
  /** Runs once a call is answered (starts the translator); must never reject. */
  onAccepted?: (call: StoredCall) => Promise<void>;
  /** Runs once a call reaches a final state (closes its LiveKit room); must never reject. */
  onFinished?: (call: StoredCall) => Promise<void>;
  /** Call events for tracing and call quality: ids and states only, never names. */
  logger?: Logger;
}) {
  async function act({ actorId, callId, action, device }: CallActionInput): Promise<StoredCall> {
    const call = await store.find(callId);
    if (!call || (actorId !== null && !isParticipant(call, actorId))) {
      throw new NotFoundError("Call not found");
    }
    const result = transition(toCallRecord(call), action, actorId, now());
    if (!result.ok) {
      if (result.reason === "RING_EXPIRED") await expireQuietly(callId);
      throw refusalError(result.reason);
    }
    const saved = await store.updateIfState(call.id, call.state, {
      state: result.state,
      ...result.patch,
    });
    if (!saved) throw await whyItChanged(call.id, action);
    logger?.info("call state changed", {
      callId: saved.id,
      action,
      from: call.state,
      to: saved.state,
      ...(saved.seconds === null ? {} : { seconds: saved.seconds }),
    });
    // Other phones stop ringing first; the translator and room closing come after.
    if (call.state === "ringing" && saved.state !== "ringing") {
      await ringer.stop(
        ringTarget(saved),
        // The phone that answered or declined already knows; a stop would flash a ghost call there.
        (action === "answer" || action === "decline") && device ? { exceptDevice: device } : {},
      );
    }
    if (saved.state === "accepted" && call.state === "ringing") await onAccepted(saved);
    if (isTerminal(saved.state)) await onFinished(saved);
    return saved;
  }

  // Lost the race: say what actually happened (ended, or answered elsewhere), not a guess.
  async function whyItChanged(callId: string, action: CallActionName): Promise<AppError> {
    const latest = await store.find(callId);
    if (!latest || isTerminal(latest.state)) return refusalError("CALL_ENDED");
    if (action === "answer" && latest.state === "accepted") {
      return new ConflictError("This call was answered on another device");
    }
    return new ConflictError("This call just changed. Check it again");
  }

  // A late answer still records the missed call; if someone else already did, that's fine.
  async function expireQuietly(callId: string) {
    try {
      await act({ actorId: null, callId, action: "expire" });
    } catch (err) {
      if (!(err instanceof ConflictError) && !(err instanceof GoneError)) throw err;
    }
  }

  return act;
}
