import { randomUUID } from "node:crypto";
import type { ConversationStore, ConversationSummary } from "./conversation-store.js";
import type { MessageStore, StoredMessage } from "./message-store.js";
import type { Person, ProfileStore } from "./profile-store.js";
import { StoreRefusal } from "./store-refusal.js";

export interface MemoryPerson extends Omit<Person, "lastSeenAt"> {
  isGuest?: boolean;
  /** E.164, for finding by phone. */
  phone?: string;
  lastSeenAt?: Date | null;
}

/** Still on the sign-up username: not findable by search yet. */
const PLACEHOLDER_USERNAME = /^u[0-9a-f]{12,}$/;

const toPerson = (p: MemoryPerson): Person => ({
  id: p.id,
  name: p.name,
  username: p.username,
  lang: p.lang,
  lastSeenAt: p.lastSeenAt ?? null,
});

interface Membership {
  userId: string;
  lastDeliveredAt: Date | null;
  lastReadAt: Date | null;
}

/**
 * In-memory people, chats and messages with the same rules as the database: one chat per
 * pair, no self-chat, a resend with the same client id never doubles, translations only land
 * on pending messages, marks only move forward. For tests.
 */
export function createMemoryChatStores({
  people,
  now,
  canContact = () => true,
}: {
  people: readonly MemoryPerson[];
  now: () => Date;
  /** The block rule (`private.can_contact`): false refuses new chats and messages (BLOCKED). */
  canContact?: (a: string, b: string) => boolean;
}): { profiles: ProfileStore; conversations: ConversationStore; messages: MessageStore } {
  const byId = new Map(people.map((p) => [p.id, p]));
  const chats = new Map<string, { pairKey: string; createdAt: Date; members: Membership[] }>();
  const messages: StoredMessage[] = [];
  const latestIn = (conversationId: string) =>
    messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => +b.createdAt - +a.createdAt)[0];

  const profiles: ProfileStore = {
    displayName: (id) => Promise.resolve(byId.get(id)?.name ?? null),
    languages: (ids) =>
      Promise.resolve(
        ids.flatMap((id) => {
          const p = byId.get(id);
          return p
            ? [{ userId: id, lang: p.lang, voiceId: null, isGuest: p.isGuest ?? false }]
            : [];
        }),
      ),
    translatedSecondsToday: () => Promise.resolve(0),
    touchLastSeen: () => Promise.resolve(),
    people: (ids) =>
      Promise.resolve(
        ids.flatMap((id) => {
          const p = byId.get(id);
          return p ? [toPerson(p)] : [];
        }),
      ),
    findByUsername: (username) => {
      const p = people.find((x) => x.username === username.toLowerCase());
      return Promise.resolve(p ? toPerson(p) : null);
    },
    findByPhone: (e164) => {
      const p = people.find((x) => x.phone === e164);
      return Promise.resolve(p ? toPerson(p) : null);
    },
    search: (viewerId, query, limit) => {
      const q = query.trim().toLowerCase();
      const matches = (p: MemoryPerson) =>
        p.username.startsWith(q) ||
        p.name
          .toLowerCase()
          .split(/\s+/)
          .some((word) => word.startsWith(q));
      const found = people.filter(
        (p) =>
          q.length >= 3 &&
          p.id !== viewerId &&
          !p.isGuest &&
          !PLACEHOLDER_USERNAME.test(p.username) &&
          canContact(viewerId, p.id) &&
          matches(p),
      );
      return Promise.resolve(found.slice(0, Math.min(limit, 10)).map(toPerson));
    },
  };

  const conversations: ConversationStore = {
    open(userId, otherId) {
      if (userId === otherId) return Promise.reject(new Error("SELF_CHAT"));
      const pairKey = [userId, otherId].sort().join(":");
      const existing = [...chats.entries()].find(([, c]) => c.pairKey === pairKey);
      if (existing) return Promise.resolve(existing[0]);
      if (!canContact(userId, otherId)) return Promise.reject(new StoreRefusal("BLOCKED"));
      const id = randomUUID();
      const member = (u: string): Membership => ({
        userId: u,
        lastDeliveredAt: null,
        lastReadAt: null,
      });
      chats.set(id, { pairKey, createdAt: now(), members: [member(userId), member(otherId)] });
      return Promise.resolve(id);
    },

    otherMember(conversationId, userId) {
      const members = chats.get(conversationId)?.members.map((m) => m.userId) ?? [];
      if (!members.includes(userId)) return Promise.resolve(null);
      return Promise.resolve(members.find((id) => id !== userId) ?? null);
    },

    list(userId) {
      const rows: ConversationSummary[] = [];
      for (const [id, chat] of chats) {
        const me = chat.members.find((m) => m.userId === userId);
        const them = chat.members.find((m) => m.userId !== userId);
        const other = byId.get(them?.userId ?? "");
        if (!me || !them || !other) continue;
        const last = latestIn(id);
        rows.push({
          conversationId: id,
          other: toPerson(other),
          lastMessage: last
            ? {
                id: last.id,
                senderId: last.senderId,
                body: last.body,
                translation: last.translation,
              }
            : null,
          lastCall: null,
          lastAt: last?.createdAt ?? chat.createdAt,
          unread: messages.filter(
            (m) =>
              m.conversationId === id &&
              m.senderId !== userId &&
              (me.lastReadAt === null || m.createdAt > me.lastReadAt),
          ).length,
          otherDeliveredAt: them.lastDeliveredAt,
          otherReadAt: them.lastReadAt,
        });
      }
      return Promise.resolve(rows.sort((a, b) => +b.lastAt - +a.lastAt));
    },

    markSeen(conversationId, userId, kind, at) {
      const me = chats.get(conversationId)?.members.find((m) => m.userId === userId);
      if (me) {
        if (!me.lastDeliveredAt || me.lastDeliveredAt < at) me.lastDeliveredAt = at;
        if (kind === "read" && (!me.lastReadAt || me.lastReadAt < at)) me.lastReadAt = at;
      }
      return Promise.resolve();
    },
  };

  const messageStore: MessageStore = {
    insert(m) {
      const existing = messages.find(
        (x) =>
          x.conversationId === m.conversationId &&
          x.senderId === m.senderId &&
          x.clientId === m.clientId,
      );
      if (existing) return Promise.resolve({ message: existing, created: false });
      const others = chats.get(m.conversationId)?.members.filter((x) => x.userId !== m.senderId);
      if (others?.some((o) => !canContact(m.senderId, o.userId))) {
        return Promise.reject(new StoreRefusal("BLOCKED"));
      }
      const message: StoredMessage = {
        id: randomUUID(),
        ...m,
        translation: null,
        translationLang: null,
        createdAt: now(),
      };
      messages.push(message);
      return Promise.resolve({ message, created: true });
    },

    failStale: () => Promise.resolve(0),
    find: (id) => Promise.resolve(messages.find((m) => m.id === id) ?? null),
    findByClient: (conversationId, senderId, clientId) =>
      Promise.resolve(
        messages.find(
          (m) =>
            m.conversationId === conversationId &&
            m.senderId === senderId &&
            m.clientId === clientId,
        ) ?? null,
      ),

    retry(id) {
      const i = messages.findIndex((m) => m.id === id && m.translationStatus === "failed");
      const current = messages[i];
      if (!current) return Promise.resolve(null);
      const next: StoredMessage = { ...current, translationStatus: "pending" };
      messages[i] = next;
      return Promise.resolve(next);
    },

    setTranslation(id, outcome) {
      const i = messages.findIndex((m) => m.id === id && m.translationStatus === "pending");
      const current = messages[i];
      if (!current) return Promise.resolve(null);
      const next: StoredMessage =
        outcome.status === "done"
          ? {
              ...current,
              translationStatus: "done",
              translation: outcome.translation,
              translationLang: outcome.translationLang,
            }
          : { ...current, translationStatus: outcome.status };
      messages[i] = next;
      return Promise.resolve(next);
    },

    page(conversationId, { before, after, limit }) {
      const mine = messages.filter((m) => m.conversationId === conversationId);
      const page = after
        ? mine.filter((m) => m.createdAt > after).sort((a, b) => +a.createdAt - +b.createdAt)
        : mine
            .filter((m) => !before || m.createdAt < before)
            .sort((a, b) => +b.createdAt - +a.createdAt);
      return Promise.resolve(page.slice(0, limit));
    },
  };

  return { profiles, conversations, messages: messageStore };
}
