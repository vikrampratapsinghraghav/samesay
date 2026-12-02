import type { CallStore, StoredCall } from "../../data/call-store.js";
import type { Person, ProfileStore } from "../../data/profile-store.js";

/**
 * A person's call history across every chat, newest first, each call with the other person
 * (one profile lookup per page). A call whose other person no longer has a profile is left out.
 */
export function createListCalls({
  store,
  people,
}: {
  store: Pick<CallStore, "listForUser">;
  people: ProfileStore["people"];
}) {
  return async ({
    userId,
    before,
    limit,
  }: {
    userId: string;
    before?: Date;
    limit: number;
  }): Promise<{ call: StoredCall; other: Person }[]> => {
    const calls = await store.listForUser(userId, { limit, ...(before ? { before } : {}) });
    if (calls.length === 0) return [];
    const otherOf = (c: StoredCall) => (c.callerId === userId ? c.calleeId : c.callerId);
    const found = new Map(
      (await people([...new Set(calls.map(otherOf))])).map((p) => [p.id, p] as const),
    );
    return calls.flatMap((call) => {
      const other = found.get(otherOf(call));
      return other ? [{ call, other }] : [];
    });
  };
}
