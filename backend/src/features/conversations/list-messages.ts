import type { CallStore, StoredCall } from "../../data/call-store.js";
import type { ConversationStore } from "../../data/conversation-store.js";
import type { MessageStore, StoredMessage } from "../../data/message-store.js";
import { NotFoundError } from "../../errors/app-error.js";

export type TimelineEntry =
  { kind: "message"; message: StoredMessage } | { kind: "call"; call: StoredCall };

const at = (e: TimelineEntry): number =>
  (e.kind === "message" ? e.message.createdAt : e.call.createdAt).getTime();

/**
 * A chat's messages and calls in one timeline: newest first before `before` (or now), or oldest
 * first after `after`, to catch up after a reconnect. Strangers get 404.
 */
export function createListMessages({
  conversations,
  messages,
  calls,
}: {
  conversations: ConversationStore;
  messages: MessageStore;
  calls: Pick<CallStore, "listByConversation">;
}) {
  return async ({
    userId,
    conversationId,
    before,
    after,
    limit,
  }: {
    userId: string;
    conversationId: string;
    before?: Date;
    after?: Date;
    limit: number;
  }): Promise<TimelineEntry[]> => {
    if (!(await conversations.otherMember(conversationId, userId))) {
      throw new NotFoundError("Chat not found");
    }
    const cursor = { limit, ...(after ? { after } : before ? { before } : {}) };
    const [m, c] = await Promise.all([
      messages.page(conversationId, cursor),
      calls.listByConversation(conversationId, cursor),
    ]);
    const entries: TimelineEntry[] = [
      ...m.map((message) => ({ kind: "message", message }) as const),
      ...c.map((call) => ({ kind: "call", call }) as const),
    ];
    const direction = after ? 1 : -1;
    return entries.sort((a, b) => direction * (at(a) - at(b))).slice(0, limit);
  };
}
