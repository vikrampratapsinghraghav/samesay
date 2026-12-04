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
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitedError,
  ServiceUnavailableError,
} from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";
import type { ChatTranslator } from "../../services/chat-translate.js";

/** Earlier messages sent to the translator as context: at most this many, and this many characters. */
const HISTORY = 6;
const HISTORY_CHARS = 1000;
/** Messages one sender may send in one chat per minute, so nobody can flood a chat. */
const SPAM_LIMIT = { max: 30, windowSeconds: 60 } as const;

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

interface TranslateDeps {
  messages: MessageStore;
  budget: Pick<RateLimitStore, "take">;
  translator: ChatTranslator | undefined;
  /** The `translation` kill switch; off, or unknown, means no translation and nothing spent. */
  translationOn?: (() => Promise<boolean>) | undefined;
  logger?: Logger;
}

/**
 * Translates one message within the sender's daily character budget, with a few earlier
 * messages as context. Never rejects: any problem is the outcome `failed` (logged).
 */
function createTranslate({
  messages,
  budget,
  translator,
  translationOn = () => Promise.resolve(true),
  logger,
}: TranslateDeps) {
  return async (message: StoredMessage, to: string, isGuest: boolean) => {
    try {
      if (!translator) throw new Error("translation not configured");
      if (!(await translationOn())) throw new Error("translation switched off");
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
  };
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
  translationOn,
  onSent = () => Promise.resolve(),
  logger,
}: {
  conversations: ConversationStore;
  messages: MessageStore;
  profiles: ProfileStore;
  /** Counts translated characters per person per day, and messages per chat per minute. */
  budget: Pick<RateLimitStore, "take">;
  /** Left out when Claude isn't configured: messages between languages arrive untranslated. */
  translator: ChatTranslator | undefined;
  translationOn?: () => Promise<boolean>;
  /** Runs once for each new message, after translation (notifies the reader); must never reject. */
  onSent?: (sent: { recipientId: string; message: StoredMessage }) => Promise<void>;
  logger?: Logger;
}) {
  const translate = createTranslate({
    messages,
    budget,
    translator,
    translationOn,
    ...(logger ? { logger } : {}),
  });

  return async ({
    senderId,
    conversationId,
    text,
    clientId,
  }: SendMessageInput): Promise<{ message: StoredMessage; created: boolean }> => {
    const otherId = await conversations.otherMember(conversationId, senderId);
    if (!otherId) throw new NotFoundError("Chat not found");
    const left = await budget.take(
      `chat-spam:${conversationId}:${senderId}`,
      SPAM_LIMIT.max,
      SPAM_LIMIT.windowSeconds,
    );
    if (left < 0) {
      // A resend of a message already saved isn't a new message: give the first one back.
      const existing = await messages.findByClient(conversationId, senderId, clientId);
      if (existing) return { message: existing, created: false };
      throw new RateLimitedError("You're sending messages too fast. Wait a moment");
    }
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

/**
 * Translates a `failed` message again (sender only). It moves failed → pending only if nobody
 * else did first, so two taps translate once. A message that needs nothing comes back as it is.
 */
export function createRetryTranslation({
  conversations,
  messages,
  profiles,
  budget,
  translator,
  translationOn,
  logger,
}: {
  conversations: Pick<ConversationStore, "otherMember">;
  messages: MessageStore;
  profiles: Pick<ProfileStore, "languages">;
  budget: Pick<RateLimitStore, "take">;
  translator: ChatTranslator | undefined;
  translationOn?: () => Promise<boolean>;
  logger?: Logger;
}) {
  const translate = createTranslate({
    messages,
    budget,
    translator,
    translationOn,
    ...(logger ? { logger } : {}),
  });
  return async ({
    senderId,
    conversationId,
    messageId,
  }: {
    senderId: string;
    conversationId: string;
    messageId: string;
  }): Promise<StoredMessage> => {
    const notFound = new NotFoundError("Message not found");
    const otherId = await conversations.otherMember(conversationId, senderId);
    if (!otherId) throw notFound;
    const message = await messages.find(messageId);
    if (message?.conversationId !== conversationId || message.senderId !== senderId) throw notFound;
    if (message.translationStatus === "done" || message.translationStatus === "none") {
      return message;
    }
    if (message.translationStatus === "pending") throw new ConflictError("Still translating");
    const claimed = await messages.retry(message.id);
    if (!claimed) throw new ConflictError("This message just changed. Check it again");
    let langs: { to: string; isGuest: boolean };
    try {
      const people = await profiles.languages([senderId, otherId]);
      const sender = people.find((p) => p.userId === senderId);
      const reader = people.find((p) => p.userId === otherId);
      if (!sender || !reader) throw new ServiceUnavailableError();
      langs = { to: reader.lang, isGuest: sender.isGuest };
    } catch (err) {
      // Never leave it pending: it goes back to failed, so a later retry can claim it.
      await messages.setTranslation(claimed.id, { status: "failed" });
      throw err;
    }
    const outcome = await translate(claimed, langs.to, langs.isGuest);
    const saved = (await messages.setTranslation(claimed.id, outcome)) ?? claimed;
    logger?.info("message translation retried", {
      messageId: saved.id,
      status: saved.translationStatus,
    });
    return saved;
  };
}

/** A translation still pending after this long was cut short (crash, deploy). */
const STALE_PENDING_MS = 5 * 60_000;

/**
 * Run by the scheduled sweep: messages stuck `pending` for over 5 minutes become `failed`, so the
 * sender sees "not translated" and can retry instead of waiting forever.
 */
export function createSweepPending({
  messages,
  now,
  logger,
}: {
  messages: Pick<MessageStore, "failStale">;
  now: () => Date;
  logger?: Logger;
}) {
  return async (): Promise<number> => {
    const count = await messages.failStale(new Date(now().getTime() - STALE_PENDING_MS));
    if (count > 0) logger?.warn("stale translations failed", { count });
    return count;
  };
}
