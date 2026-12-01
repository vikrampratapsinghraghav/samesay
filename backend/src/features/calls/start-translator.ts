import type { StoredCall } from "../../data/call-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";
import type { TranslatorDispatch } from "../../services/translator-dispatch.js";

/**
 * When a call is answered, sends the translator into its room if the two people speak different
 * languages. Never rejects: without the translator the call still works, untranslated.
 */
export function createStartTranslator({
  profiles,
  dispatch,
  logger,
}: {
  profiles: ProfileStore;
  dispatch: TranslatorDispatch;
  logger: Logger;
}) {
  return async (call: Pick<StoredCall, "code" | "callerId" | "calleeId">): Promise<void> => {
    try {
      const people = await profiles.languages([call.callerId, call.calleeId]);
      const order = [call.callerId, call.calleeId];
      people.sort((a, b) => order.indexOf(a.userId) - order.indexOf(b.userId));
      if (people.length !== 2 || people[0]?.lang === people[1]?.lang) return;
      await dispatch.start(call.code, JSON.stringify({ participants: people }));
    } catch (err) {
      logger.error("translator not started", {
        room: call.code,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
