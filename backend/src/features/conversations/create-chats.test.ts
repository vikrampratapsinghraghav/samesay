import { describe, expect, it } from "vitest";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import { createMemoryChatStores, type MemoryPerson } from "../../data/memory-chat-stores.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { ChatTranslator } from "../../services/chat-translate.js";
import { createChats } from "./create-chats.js";

/** Chats wired to in-memory stores, with a daily budget counted in memory. */
function inMemoryChats(people: readonly MemoryPerson[], translator: ChatTranslator) {
  const now = () => new Date();
  const used = new Map<string, number>();
  const budget: Pick<RateLimitStore, "take"> = {
    take: (key, max, _windowSeconds, cost = 1) => {
      const total = (used.get(key) ?? 0) + cost;
      used.set(key, total);
      return Promise.resolve(max - total);
    },
  };
  return createChats({
    ...createMemoryChatStores({ people, now }),
    calls: createMemoryCallStore({ members: {}, now }),
    blocks: { hasBlocked: () => Promise.resolve(false) },
    budget,
    translator,
    now,
  });
}

const VIKRAM = {
  id: "a0000000-0000-4000-8000-000000000001",
  name: "Vikram",
  username: "vikram",
  lang: "en",
};
const ANNA = {
  id: "b0000000-0000-4000-8000-000000000001",
  name: "Anna",
  username: "anna",
  lang: "uz",
};

describe("chats wired together", () => {
  it("open, send, list and read, end to end", async () => {
    const chats = inMemoryChats([VIKRAM, ANNA], {
      translate: ({ text }) => Promise.resolve(`uz:${text}`),
    });
    const { conversationId } = await chats.open({ userId: VIKRAM.id, username: "anna" });
    await chats.send({
      senderId: VIKRAM.id,
      conversationId,
      text: "Hi",
      clientId: "c0000000-0000-4000-8000-000000000001",
    });
    const [row] = await chats.list(ANNA.id);
    expect(row).toMatchObject({
      conversationId,
      unread: 1,
      lastMessage: { body: "Hi", translation: "uz:Hi" },
    });
    await chats.markSeen({ userId: ANNA.id, conversationId, kind: "read", upTo: new Date() });
    expect((await chats.list(ANNA.id))[0]?.unread).toBe(0);
  });

  it("the daily budget is passed through: past it, messages arrive untranslated", async () => {
    const chats = inMemoryChats([VIKRAM, ANNA], {
      translate: ({ text }) => Promise.resolve(`uz:${text}`),
    });
    const { conversationId } = await chats.open({ userId: VIKRAM.id, username: "anna" });
    const long = "x".repeat(2000);
    const statuses = [];
    for (let n = 0; n < 11; n++) {
      const { message } = await chats.send({
        senderId: VIKRAM.id,
        conversationId,
        text: long,
        clientId: `c0000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
      });
      statuses.push(message.translationStatus);
    }
    expect(statuses.slice(0, 10).every((s) => s === "done")).toBe(true);
    expect(statuses[10]).toBe("failed");
  });
});
