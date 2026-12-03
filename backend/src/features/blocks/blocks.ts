import type { BlockStore } from "../../data/block-store.js";
import type { Person, ProfileStore } from "../../data/profile-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { NotFoundError, ValidationError } from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";

/**
 * Blocking someone stops all contact both ways (messages, calls, new chats). The database
 * enforces it (`private.can_contact` triggers); this lists, adds and lifts blocks.
 */
export function createBlocks({
  blocks,
  profiles,
  logger,
}: {
  blocks: BlockStore;
  profiles: Pick<ProfileStore, "people">;
  logger?: Logger;
}) {
  return {
    /** The people you blocked, newest first. */
    async list(userId: string): Promise<Person[]> {
      const ids = await blocks.blockedBy(userId);
      const people = new Map((await profiles.people(ids)).map((p) => [p.id, p]));
      return ids.flatMap((id) => people.get(id) ?? []);
    },

    async block(userId: string, otherId: string): Promise<void> {
      await blocks.block(userId, otherId).catch((err: unknown) => {
        if (err instanceof StoreRefusal && err.code === "SELF_BLOCK") {
          throw new ValidationError("You can't block yourself");
        }
        if (err instanceof StoreRefusal && err.code === "NO_PROFILE") {
          throw new NotFoundError("Person not found");
        }
        throw err;
      });
      logger?.info("person blocked", { userId, otherId });
    },

    async unblock(userId: string, otherId: string): Promise<void> {
      await blocks.unblock(userId, otherId);
      logger?.info("person unblocked", { userId, otherId });
    },
  };
}

export type Blocks = ReturnType<typeof createBlocks>;
