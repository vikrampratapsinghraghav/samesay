import type { CallStore, StoredCall } from "../../data/call-store.js";
import { ConflictError, GoneError } from "../../errors/app-error.js";
import type { CallActionInput } from "./act-on-call.js";

/**
 * LiveKit reported that a call's room is empty and closed (both apps hung up, crashed or lost
 * their connection): a call still marked as going is ended, so nobody stays "busy".
 */
export function createRoomEnded({
  store,
  act,
}: {
  store: CallStore;
  act: (input: CallActionInput) => Promise<StoredCall>;
}) {
  return async (room: string): Promise<void> => {
    const call = await store.findByCode(room);
    if (call?.state !== "accepted") return;
    try {
      await act({ actorId: null, callId: call.id, action: "end" });
    } catch (err) {
      // Someone hung up at the same moment: already settled.
      if (!(err instanceof ConflictError) && !(err instanceof GoneError)) throw err;
    }
  };
}
