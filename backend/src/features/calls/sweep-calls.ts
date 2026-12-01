import type { CallStore, StoredCall } from "../../data/call-store.js";
import { CONNECT_MS, MAX_CALL_MS } from "../../domain/call-state.js";
import { ConflictError, GoneError } from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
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
  logger,
}: {
  store: CallStore;
  act: (input: CallActionInput) => Promise<StoredCall>;
  now: () => Date;
  logger?: Logger;
}) {
  return async (): Promise<{ expired: number; failed: number }> => {
    const at = now();
    const due = await store.listOverdue(at, {
      notJoinedBefore: new Date(at.getTime() - CONNECT_MS),
      startedBefore: new Date(at.getTime() - MAX_CALL_MS),
    });
    let expired = 0;
    let failed = 0;
    for (const call of due) {
      try {
        await act({ actorId: null, callId: call.id, action: "expire" });
        expired++;
      } catch (err) {
        // Settled by someone else meanwhile: nothing to do. Anything else is a real failure:
        // log it and keep going, so one bad call doesn't stop the rest.
        if (err instanceof ConflictError || err instanceof GoneError) continue;
        failed++;
        logger?.error("sweep could not settle a call", {
          callId: call.id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return { expired, failed };
  };
}
