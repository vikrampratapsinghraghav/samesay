import { randomUUID } from "node:crypto";
import type { CallChanges, CallStore, StoredCall } from "./call-store.js";
import { StoreRefusal } from "./store-refusal.js";

/**
 * In-memory `CallStore` with the same rules as `start_call()` and `updateIfState()` in the
 * database: same-moment calls merge, a busy person gives a busy record, at most `ringLimit`
 * calls an hour to the same person (busy ones included), first writer wins.
 * For tests.
 */
export function createMemoryCallStore({
  members,
  now,
  canContact = () => true,
}: {
  /** conversationId → its two members */
  members: Record<string, readonly [string, string]>;
  now: () => Date;
  /** The block rule (`private.can_contact`): false refuses the call (BLOCKED). */
  canContact?: (a: string, b: string) => boolean;
}): CallStore {
  const calls = new Map<string, StoredCall>();
  // "Open" = accepted, or still ringing within its ring time (a stale ring the sweep hasn't
  // reached yet doesn't count).
  const open = () =>
    [...calls.values()].filter(
      (c) => c.state === "accepted" || (c.state === "ringing" && c.ringExpiresAt > now()),
    );

  return {
    start({ callerId, conversationId, type, code, ringSeconds, ringLimit }) {
      const pair = members[conversationId];
      if (!pair?.includes(callerId)) {
        return Promise.reject(new StoreRefusal("NOT_A_MEMBER"));
      }
      const calleeId = pair[0] === callerId ? pair[1] : pair[0];
      const between = open().find(
        (c) =>
          (c.callerId === callerId && c.calleeId === calleeId) ||
          (c.callerId === calleeId && c.calleeId === callerId),
      );
      if (between) return Promise.resolve(between);
      if (!canContact(callerId, calleeId)) return Promise.reject(new StoreRefusal("BLOCKED"));
      const t = now();
      const hourAgo = t.getTime() - 3_600_000;
      const rangLastHour = [...calls.values()].filter(
        (c) =>
          c.callerId === callerId && c.calleeId === calleeId && c.createdAt.getTime() > hourAgo,
      ).length;
      if (rangLastHour >= ringLimit) {
        return Promise.reject(new StoreRefusal("RING_LIMIT"));
      }
      const busy = open().some((c) =>
        [c.callerId, c.calleeId].some((id) => id === callerId || id === calleeId),
      );
      const call: StoredCall = {
        id: randomUUID(),
        code,
        conversationId,
        callerId,
        calleeId,
        type,
        state: busy ? "busy" : "ringing",
        createdAt: t,
        ringExpiresAt: busy ? t : new Date(t.getTime() + ringSeconds * 1000),
        answeredAt: null,
        callerJoinedAt: null,
        calleeJoinedAt: null,
        endedAt: busy ? t : null,
        seconds: busy ? 0 : null,
      };
      calls.set(call.id, call);
      return Promise.resolve(call);
    },

    find(id) {
      return Promise.resolve(calls.get(id) ?? null);
    },

    updateIfState(id, from, changes: CallChanges) {
      const call = calls.get(id);
      if (call?.state !== from) return Promise.resolve(null);
      const next: StoredCall = { ...call, ...changes };
      calls.set(id, next);
      return Promise.resolve(next);
    },

    listByConversation(conversationId, { before, after, limit }) {
      const mine = [...calls.values()].filter((c) => c.conversationId === conversationId);
      const page = after
        ? mine.filter((c) => c.createdAt > after).sort((a, b) => +a.createdAt - +b.createdAt)
        : mine
            .filter((c) => !before || c.createdAt < before)
            .sort((a, b) => +b.createdAt - +a.createdAt);
      return Promise.resolve(page.slice(0, limit));
    },

    listForUser(userId, { before, limit }) {
      return Promise.resolve(
        [...calls.values()]
          .filter((c) => c.callerId === userId || c.calleeId === userId)
          .filter((c) => !before || c.createdAt < before)
          .sort((a, b) => +b.createdAt - +a.createdAt)
          .slice(0, limit),
      );
    },

    findByCode(code) {
      return Promise.resolve([...calls.values()].find((c) => c.code === code) ?? null);
    },

    listOverdue(at, { notJoinedBefore, startedBefore }) {
      return Promise.resolve(
        [...calls.values()].filter(
          (c) =>
            (c.state === "ringing" && c.ringExpiresAt <= at) ||
            (c.state === "accepted" &&
              c.answeredAt !== null &&
              ((c.answeredAt <= notJoinedBefore &&
                (c.callerJoinedAt === null || c.calleeJoinedAt === null)) ||
                c.answeredAt <= startedBefore)),
        ),
      );
    },
  };
}
