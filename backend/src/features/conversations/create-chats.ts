import type { CallStore } from "../../data/call-store.js";
import type { ConversationStore, ConversationSummary } from "../../data/conversation-store.js";
import type { MessageStore, StoredMessage } from "../../data/message-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { Logger } from "../../lib/logger.js";
import type { ChatTranslator } from "../../services/chat-translate.js";
import { createListMessages } from "./list-messages.js";
import { createMarkSeen } from "./mark-seen.js";
import { createFindPerson, createOpenConversation } from "./open-conversation.js";
import { createSendMessage } from "./send-message.js";

/** Every chat use case, wired to its stores and the translator. */
export function createChats({
  profiles,
  conversations,
  messages,
  calls,
  budget,
  translator,
  onSent,
  logger,
  now = () => new Date(),
}: {
  profiles: ProfileStore;
  conversations: ConversationStore;
  messages: MessageStore;
  calls: Pick<CallStore, "listByConversation">;
  budget: Pick<RateLimitStore, "take">;
  translator: ChatTranslator | undefined;
  /** Notifies the reader of a new message; must never reject. */
  onSent?: (sent: { recipientId: string; message: StoredMessage }) => Promise<void>;
  logger?: Logger;
  now?: () => Date;
}) {
  return {
    findPerson: createFindPerson({ profiles }),
    open: createOpenConversation({ profiles, conversations }),
    list: (userId: string): Promise<ConversationSummary[]> => conversations.list(userId),
    messages: createListMessages({ conversations, messages, calls }),
    send: createSendMessage({
      conversations,
      messages,
      profiles,
      budget,
      translator,
      ...(onSent ? { onSent } : {}),
      ...(logger ? { logger } : {}),
    }),
    markSeen: createMarkSeen({ conversations, now }),
  };
}

export type Chats = ReturnType<typeof createChats>;
