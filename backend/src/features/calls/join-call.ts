import { callIdentity } from "@samesay/contracts";
import type { CallStore } from "../../data/call-store.js";
import { transition } from "../../domain/call-state.js";
import { ConflictError, NotFoundError, ServiceUnavailableError } from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
import type { CallTokens } from "../../services/livekit-token.js";
import { isParticipant, refusalError, toCallRecord } from "./call-view.js";

/**
 * A LiveKit token for one call: the caller from the start, the callee once they've answered.
 * The first join time is saved (the sweep uses it). One retry covers the call being answered
 * at the same moment the caller joins.
 */
export function createJoinCall({
  store,
  tokens,
  now,
  logger,
}: {
  store: CallStore;
  tokens: CallTokens | undefined;
  now: () => Date;
  logger?: Logger;
}) {
  return async ({
    actorId,
    callId,
  }: {
    actorId: string;
    callId: string;
  }): Promise<{ token: string; url: string }> => {
    if (!tokens) throw new ServiceUnavailableError("Calls aren't set up yet");
    for (let attempt = 0; attempt < 2; attempt++) {
      const call = await store.find(callId);
      if (!call || !isParticipant(call, actorId)) throw new NotFoundError("Call not found");
      const result = transition(toCallRecord(call), "join", actorId, now());
      if (!result.ok) throw refusalError(result.reason);
      const saved =
        Object.keys(result.patch).length === 0 ||
        (await store.updateIfState(call.id, call.state, result.patch)) !== null;
      if (saved) {
        logger?.info("call joined", {
          callId: call.id,
          side: actorId === call.callerId ? "caller" : "callee",
          rejoin: Object.keys(result.patch).length === 0,
        });
        // One identity per person: joining from a second device replaces the first in the
        // room instead of adding another participant (and another paid translation stream).
        return tokens.forCall({ room: call.code, identity: callIdentity(actorId) });
      }
    }
    throw new ConflictError("This call just changed. Try again");
  };
}
