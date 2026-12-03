import type { ConversationStore } from "../../data/conversation-store.js";
import type { MessageStore, StoredMessage } from "../../data/message-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import {
  CHAT_BUDGET_WINDOW_SECONDS,
  CHAT_CHARACTERS_PER_DAY,
  chatBudgetKey,
} from "../../domain/translation-budget.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { ForbiddenError, NotFoundError, ServiceUnavailableError } from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
import type { ChatTranslator } from "../../services/chat-translate.js";

/** Earlier messages sent to the translator as context: at most this many, and this many characters. */
const HISTORY = 6;
const HISTORY_CHARS = 1000;

/**
 * Earlier bodies, oldest first, newest kept, within HISTORY_CHARS. Context isn't charged to the
 * budget, so it must stay small.
 */
function recentContext(newestFirst: readonly StoredMessage[]): string[] {
  const kept: string[] = [];
  let total = 0;
  for (const { body } of newestFirst) {
    if (total + body.length > HISTORY_CHARS) break;
    kept.unshift(body);
    total += body.length;
  }
  return kept;
}

export interface SendMessageInput {
  senderId: string;
  conversationId: string;
  text: string;
  /** The sending app's id for this message; the same id again returns the first message. */
  clientId: string;
}

/**
 * Saves a message, then translates it into the other person's language. Saving comes first, so
 * the message reaches the other phone (Realtime) straight away. A failed translation, or a used-up
 * daily budget, never fails the send: the message arrives untranslated (`failed`).
 */
export function createSendMessage({
  conversations,
  messages,
  profiles,
  budget,
  translator,
  onSent = () => Promise.resolve(),
  logger,
}: {
  conversations: ConversationStore;
  messages: MessageStore;
  profiles: ProfileStore;
  /** Counts translated characters per person per day. */
  budget: Pick<RateLimitStore, "take">;
  /** Left out when Claude isn't configured: messages between languages arrive untranslated. */
  translator: ChatTranslator | undefined;
  /** Runs once for each new message, after translation (notifies the reader); must never reject. */
  onSent?: (sent: { recipientId: string; message: StoredMessage }) => Promise<void>;
  logger?: Logger;
}) {
  async function translate(message: StoredMessage, to: string, isGuest: boolean) {
    try {
      if (!translator) throw new Error("translation not configured");
      const limit = CHAT_CHARACTERS_PER_DAY[isGuest ? "guest" : "user"];
      const left = await budget.take(
        chatBudgetKey(message.senderId),
        limit,
        CHAT_BUDGET_WINDOW_SECONDS,
        message.body.length,
      );
      if (left < 0) throw new Error("chat translation budget used up");
      const history = recentContext(
        await messages.page(message.conversationId, { before: message.createdAt, limit: HISTORY }),
      );
      const translation = await translator.translate({
        text: message.body,
        from: message.lang,
        to,
        history,
      });
      return { status: "done", translation, translationLang: to } as const;
    } catch (err) {
      logger?.warn("message not translated", {
        messageId: message.id,
        error: err instanceof Error ? err.message : String(err),
      });
      return { status: "failed" } as const;
    }
  }

  return async ({
    senderId,
    conversationId,
    text,
    clientId,
  }: SendMessageInput): Promise<{ message: StoredMessage; created: boolean }> => {
    const otherId = await conversations.otherMember(conversationId, senderId);
    if (!otherId) throw new NotFoundError("Chat not found");
    const people = await profiles.languages([senderId, otherId]);
    const sender = people.find((p) => p.userId === senderId);
    const reader = people.find((p) => p.userId === otherId);
    if (!sender || !reader) throw new ServiceUnavailableError();

    const saved = await messages
      .insert({
        conversationId,
        senderId,
        clientId,
        body: text,
        lang: sender.lang,
        translationStatus: sender.lang === reader.lang ? "none" : "pending",
      })
      .catch((err: unknown) => {
        if (err instanceof StoreRefusal && err.code === "BLOCKED") {
          throw new ForbiddenError("You can't message this person");
        }
        throw err;
      });
    let message = saved.message;
    // Also picks up a resend whose first try stopped before translating.
    if (message.translationStatus === "pending") {
      const outcome = await translate(message, reader.lang, sender.isGuest);
      message = (await messages.setTranslation(message.id, outcome)) ?? message;
    }
    if (saved.created) await onSent({ recipientId: otherId, message });
    return { message, created: saved.created };
  };
}
