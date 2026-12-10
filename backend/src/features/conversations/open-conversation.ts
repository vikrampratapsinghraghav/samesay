import type { BlockStore } from "../../data/block-store.js";
import type { ConversationStore } from "../../data/conversation-store.js";
import type { Person, ProfileStore } from "../../data/profile-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { NotFoundError, ValidationError } from "../../errors/app-error.js";

const NOBODY = "Nobody has that username";

/**
 * Finds someone by exact username. Search (features/people-search) is capped and rate-limited,
 * and there's no listing, so users can't be harvested. Someone who blocked you looks like nobody.
 */
/**
 * Finds someone by their full phone number, with the same rule: blocked looks like nobody.
 * Only an exact number matches, the phone is never sent back, and the route is rate-limited.
 */
export function createFindPersonByPhone({
  profiles,
  blocks,
}: {
  profiles: ProfileStore;
  blocks: Pick<BlockStore, "hasBlocked">;
}) {
  return async (viewerId: string, e164: string): Promise<Person> => {
    const person = await profiles.findByPhone(e164);
    if (!person || (person.id !== viewerId && (await blocks.hasBlocked(person.id, viewerId)))) {
      throw new NotFoundError("Nobody on Samesay has that number");
    }
    return person;
  };
}

export function createFindPerson({
  profiles,
  blocks,
}: {
  profiles: ProfileStore;
  blocks: Pick<BlockStore, "hasBlocked">;
}) {
  return async (viewerId: string, username: string): Promise<Person> => {
    const person = await profiles.findByUsername(username);
    if (!person || (person.id !== viewerId && (await blocks.hasBlocked(person.id, viewerId)))) {
      throw new NotFoundError(NOBODY);
    }
    return person;
  };
}

/** Opens the chat with someone by username, or returns the one already there. */
export function createOpenConversation({
  profiles,
  conversations,
  blocks,
}: {
  profiles: ProfileStore;
  conversations: ConversationStore;
  blocks: Pick<BlockStore, "hasBlocked">;
}) {
  const find = createFindPerson({ profiles, blocks });
  return async ({
    userId,
    username,
  }: {
    userId: string;
    username: string;
  }): Promise<{ conversationId: string; other: Person }> => {
    const other = await find(userId, username);
    if (other.id === userId) throw new ValidationError("You can't start a chat with yourself");
    const conversationId = await conversations.open(userId, other.id).catch((err: unknown) => {
      // Blocked either way: a new chat looks the same as an unknown username.
      if (err instanceof StoreRefusal && err.code === "BLOCKED") throw new NotFoundError(NOBODY);
      throw err;
    });
    return { conversationId, other };
  };
}
