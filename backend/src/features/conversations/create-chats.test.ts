import { describe, expect, it } from "vitest";
import { createInMemoryChats } from "./create-chats.js";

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

describe("chats in memory", () => {
  it("open, send, list and read, end to end", async () => {
    const chats = createInMemoryChats({
      people: [VIKRAM, ANNA],
      translator: { translate: ({ text }) => Promise.resolve(`uz:${text}`) },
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

  it("the in-memory budget runs out like the real one", async () => {
    const chats = createInMemoryChats({
      people: [VIKRAM, ANNA],
      translator: { translate: ({ text }) => Promise.resolve(`uz:${text}`) },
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
