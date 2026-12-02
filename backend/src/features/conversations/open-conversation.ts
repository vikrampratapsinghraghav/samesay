import type { ConversationStore } from "../../data/conversation-store.js";
import type { Person, ProfileStore } from "../../data/profile-store.js";
import { NotFoundError, ValidationError } from "../../errors/app-error.js";

/** Finds someone by exact username. There's no search or listing, so users can't be harvested. */
export function createFindPerson({ profiles }: { profiles: ProfileStore }) {
  return async (username: string): Promise<Person> => {
    const person = await profiles.findByUsername(username);
    if (!person) throw new NotFoundError("Nobody has that username");
    return person;
  };
}

/** Opens the chat with someone by username, or returns the one already there. */
export function createOpenConversation({
  profiles,
  conversations,
}: {
  profiles: ProfileStore;
  conversations: ConversationStore;
}) {
  const find = createFindPerson({ profiles });
  return async ({
    userId,
    username,
  }: {
    userId: string;
    username: string;
  }): Promise<{ conversationId: string; other: Person }> => {
    const other = await find(username);
    if (other.id === userId) throw new ValidationError("You can't start a chat with yourself");
    return { conversationId: await conversations.open(userId, other.id), other };
  };
}
