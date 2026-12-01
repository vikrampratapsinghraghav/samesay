import type { StoredCall } from "../../data/call-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import { TRANSLATION_SECONDS_PER_DAY } from "../../domain/translation-budget.js";
import type { Logger } from "../../lib/logger.js";
import type { TranslatorDispatch } from "../../services/translator-dispatch.js";

/** Below this, translating isn't worth starting: it would cut out almost at once. */
const MIN_USEFUL_SECONDS = 60;

/**
 * When a call is answered, sends the translator into its room if the two people speak different
 * languages and both have translation time left today. The translator stops itself when the
 * smaller of the two budgets runs out. Never rejects: without it the call still works.
 */
export function createStartTranslator({
  profiles,
  markTranslated,
  dispatch,
  logger,
}: {
  profiles: ProfileStore;
  /** Records that the call counts toward both people's budgets. */
  markTranslated: (callId: string) => Promise<void>;
  dispatch: TranslatorDispatch;
  logger: Logger;
}) {
  return async (call: Pick<StoredCall, "id" | "code" | "callerId" | "calleeId">): Promise<void> => {
    try {
      const order = [call.callerId, call.calleeId];
      const people = (await profiles.languages(order)).sort(
        (a, b) => order.indexOf(a.userId) - order.indexOf(b.userId),
      );
      if (people.length !== 2 || people[0]?.lang === people[1]?.lang) return;

      const left = await Promise.all(
        people.map(async (p) => {
          const budget = TRANSLATION_SECONDS_PER_DAY[p.isGuest ? "guest" : "user"];
          return budget - (await profiles.translatedSecondsToday(p.userId));
        }),
      );
      const limitSeconds = Math.min(...left);
      if (limitSeconds < MIN_USEFUL_SECONDS) {
        logger.info("translation budget used up", { callId: call.id });
        return;
      }

      const participants = people.map(({ userId, lang, voiceId }) => ({ userId, lang, voiceId }));
      await dispatch.start(call.code, JSON.stringify({ participants, limitSeconds }));
      await markTranslated(call.id);
    } catch (err) {
      logger.error("translator not started", {
        callId: call.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
