import type { CallStore } from "../../data/call-store.js";
import type { ConversationStore, ConversationSummary } from "../../data/conversation-store.js";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { createMemoryChatStores, type MemoryPerson } from "../../data/memory-chat-stores.js";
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
  budget: RateLimitStore;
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

/** Chats kept in memory, for local runs without Supabase and for API tests. */
export function createInMemoryChats({
  people,
  translator,
  now = () => new Date(),
}: {
  people: readonly MemoryPerson[];
  translator?: ChatTranslator;
  now?: () => Date;
}): Chats {
  const stores = createMemoryChatStores({ people, now });
  const used = new Map<string, number>();
  const budget: RateLimitStore = {
    take: (key, max, _windowSeconds, cost = 1) => {
      const total = (used.get(key) ?? 0) + cost;
      used.set(key, total);
      return Promise.resolve(max - total);
    },
  };
  return createChats({
    ...stores,
    calls: createMemoryCallStore({ members: {}, now }),
    budget,
    translator,
    now,
  });
}
