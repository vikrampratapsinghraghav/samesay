import type { ConversationStore } from "../../data/conversation-store.js";
import { NotFoundError } from "../../errors/app-error.js";

/**
 * Records that a person's phone received (delivered) or showed (read) a chat's messages up to
 * `upTo`. A time in the future counts as now; marks never move backward. Strangers get 404.
 */
export function createMarkSeen({
  conversations,
  now,
}: {
  conversations: ConversationStore;
  now: () => Date;
}) {
  return async ({
    userId,
    conversationId,
    kind,
    upTo,
  }: {
    userId: string;
    conversationId: string;
    kind: "delivered" | "read";
    upTo: Date;
  }): Promise<void> => {
    if (!(await conversations.otherMember(conversationId, userId))) {
      throw new NotFoundError("Chat not found");
    }
    const latest = now();
    await conversations.markSeen(conversationId, userId, kind, upTo > latest ? latest : upTo);
  };
}
