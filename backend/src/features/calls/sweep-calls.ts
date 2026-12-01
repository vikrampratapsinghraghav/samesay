import type { CallStore, StoredCall } from "../../data/call-store.js";
import { CONNECT_MS, MAX_CALL_MS } from "../../domain/call-state.js";
import { AppError } from "../../errors/app-error.js";
import type { CallActionInput } from "./act-on-call.js";

/**
 * Run every minute by the scheduler: calls nobody answered in 45 s, or answered but not joined
 * within 30 s, become missed (and stop ringing); calls running past 4 hours are ended.
 * Calls settled meanwhile are skipped.
 */
export function createSweepCalls({
  store,
  act,
  now,
}: {
  store: CallStore;
  act: (input: CallActionInput) => Promise<StoredCall>;
  now: () => Date;
}) {
  return async (): Promise<{ expired: number }> => {
    const at = now();
    const due = await store.listOverdue(at, {
      notJoinedBefore: new Date(at.getTime() - CONNECT_MS),
      startedBefore: new Date(at.getTime() - MAX_CALL_MS),
    });
    let expired = 0;
    for (const call of due) {
      try {
        await act({ actorId: null, callId: call.id, action: "expire" });
        expired++;
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
      }
    }
    return { expired };
  };
}
