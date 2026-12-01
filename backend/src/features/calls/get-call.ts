import type { CallStore, StoredCall } from "../../data/call-store.js";
import { transition } from "../../domain/call-state.js";
import { ConflictError, GoneError, NotFoundError } from "../../errors/app-error.js";
import type { CallActionInput } from "./act-on-call.js";
import { isParticipant, toCallRecord } from "./call-view.js";

/** Reads a call for one of its two people, expiring it first if it's overdue. */
export function createGetCall({
  store,
  act,
  now,
}: {
  store: CallStore;
  act: (input: CallActionInput) => Promise<StoredCall>;
  now: () => Date;
}) {
  return async ({ actorId, callId }: { actorId: string; callId: string }): Promise<StoredCall> => {
    const call = await store.find(callId);
    if (!call || !isParticipant(call, actorId)) throw new NotFoundError("Call not found");
    if (!transition(toCallRecord(call), "expire", null, now()).ok) return call;
    try {
      return await act({ actorId: null, callId, action: "expire" });
    } catch (err) {
      // Someone else settled it first: show what's there now.
      if (!(err instanceof ConflictError) && !(err instanceof GoneError)) throw err;
      return (await store.find(callId)) ?? call;
    }
  };
}
