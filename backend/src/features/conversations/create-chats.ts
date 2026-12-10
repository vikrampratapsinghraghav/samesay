import type { BlockStore } from "../../data/block-store.js";
import type { CallStore } from "../../data/call-store.js";
import type { ConversationStore, ConversationSummary } from "../../data/conversation-store.js";
import type { MessageStore, StoredMessage } from "../../data/message-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { Logger } from "../../lib/logger.js";
import type { ChatTranslator } from "../../services/chat-translate.js";
import { createListMessages } from "./list-messages.js";
import { createMarkSeen } from "./mark-seen.js";
import {
  createFindPerson,
  createFindPersonByPhone,
  createOpenConversation,
} from "./open-conversation.js";
import { createRetryTranslation, createSendMessage, createSweepPending } from "./send-message.js";

/** Every chat use case, wired to its stores and the translator. */
export function createChats({
  profiles,
  conversations,
  messages,
  calls,
  blocks,
  budget,
  translator,
  translationOn,
  onSent,
  logger,
  now = () => new Date(),
}: {
  profiles: ProfileStore;
  conversations: ConversationStore;
  messages: MessageStore;
  calls: Pick<CallStore, "listByConversation">;
  blocks: Pick<BlockStore, "hasBlocked">;
  budget: Pick<RateLimitStore, "take">;
  translator: ChatTranslator | undefined;
  /** The `translation` kill switch (off or unknown: messages arrive untranslated). */
  translationOn?: () => Promise<boolean>;
  /** Notifies the reader of a new message; must never reject. */
  onSent?: (sent: { recipientId: string; message: StoredMessage }) => Promise<void>;
  logger?: Logger;
  now?: () => Date;
}) {
  return {
    findPerson: createFindPerson({ profiles, blocks }),
    findPersonByPhone: createFindPersonByPhone({ profiles, blocks }),
    open: createOpenConversation({ profiles, conversations, blocks }),
    list: (userId: string): Promise<ConversationSummary[]> => conversations.list(userId),
    messages: createListMessages({ conversations, messages, calls }),
    send: createSendMessage({
      conversations,
      messages,
      profiles,
      budget,
      translator,
      ...(translationOn ? { translationOn } : {}),
      ...(onSent ? { onSent } : {}),
      ...(logger ? { logger } : {}),
    }),
    retry: createRetryTranslation({
      conversations,
      messages,
      profiles,
      budget,
      translator,
      ...(translationOn ? { translationOn } : {}),
      ...(logger ? { logger } : {}),
    }),
    markSeen: createMarkSeen({ conversations, now }),
    sweepPending: createSweepPending({ messages, now, ...(logger ? { logger } : {}) }),
  };
}

export type Chats = ReturnType<typeof createChats>;
