import type { BlockStore } from "./block-store.js";
import { StoreRefusal } from "./store-refusal.js";

/**
 * In-memory `BlockStore` with the database's rules: no self-block, unknown people refused, one
 * row per pair and direction. `canContact` is `private.can_contact` for the memory chat and call
 * stores. For tests.
 */
export function createMemoryBlockStore({ people }: { people: readonly string[] }): BlockStore & {
  canContact: (a: string, b: string) => boolean;
} {
  const rows: { blocker: string; blocked: string }[] = [];
  const has = (blocker: string, blocked: string) =>
    rows.some((r) => r.blocker === blocker && r.blocked === blocked);
  return {
    block(userId, otherId) {
      if (userId === otherId) return Promise.reject(new StoreRefusal("SELF_BLOCK"));
      if (!people.includes(otherId)) return Promise.reject(new StoreRefusal("NO_PROFILE"));
      if (!has(userId, otherId)) rows.unshift({ blocker: userId, blocked: otherId });
      return Promise.resolve();
    },
    unblock(userId, otherId) {
      const i = rows.findIndex((r) => r.blocker === userId && r.blocked === otherId);
      if (i >= 0) rows.splice(i, 1);
      return Promise.resolve();
    },
    blockedBy: (userId) =>
      Promise.resolve(rows.filter((r) => r.blocker === userId).map((r) => r.blocked)),
    hasBlocked: (blocker, blocked) => Promise.resolve(has(blocker, blocked)),
    canContact: (a, b) => !has(a, b) && !has(b, a),
  };
}
