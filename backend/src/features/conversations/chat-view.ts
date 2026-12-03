import type { PublicConversation, PublicMessage } from "@samesay/contracts";
import type { ConversationSummary } from "../../data/conversation-store.js";
import type { StoredMessage } from "../../data/message-store.js";

/** What apps see of a message: the shared `PublicMessage` shape from @samesay/contracts. */
export function toPublicMessage(m: StoredMessage): PublicMessage {
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    clientId: m.clientId,
    body: m.body,
    lang: m.lang,
    translation: m.translation,
    translationLang: m.translationLang,
    translationStatus: m.translationStatus,
    createdAt: m.createdAt.toISOString(),
  };
}

/** One chat-list row as apps see it. */
export function toPublicConversation(s: ConversationSummary): PublicConversation {
  return {
    id: s.conversationId,
    other: { ...s.other, lastSeenAt: s.other.lastSeenAt?.toISOString() ?? null },
    lastMessage: s.lastMessage,
    lastCall: s.lastCall,
    lastAt: s.lastAt.toISOString(),
    unread: s.unread,
    otherDeliveredAt: s.otherDeliveredAt?.toISOString() ?? null,
    otherReadAt: s.otherReadAt?.toISOString() ?? null,
  };
}
