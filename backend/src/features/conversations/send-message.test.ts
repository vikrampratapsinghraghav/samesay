import { describe, expect, it } from "vitest";
import { createMemoryChatStores } from "../../data/memory-chat-stores.js";
import type { StoredMessage } from "../../data/message-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { ChatTranslator } from "../../services/chat-translate.js";
import { createSendMessage } from "./send-message.js";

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
const SAM = {
  id: "c0000000-0000-4000-8000-000000000001",
  name: "Sam",
  username: "sam",
  lang: "en",
};
const EVE = {
  id: "e0000000-0000-4000-8000-000000000001",
  name: "Eve",
  username: "eve",
  lang: "en",
};
const id = (n: number) => `d0000000-0000-4000-8000-00000000000${String(n)}`;

function setup({
  translator,
  configured = true,
  left = 100,
}: { translator?: ChatTranslator; configured?: boolean; left?: number } = {}) {
  let blocked = false;
  const notified: { recipientId: string; message: StoredMessage }[] = [];
  let t = Date.parse("2026-12-01T12:00:00Z");
  const stores = createMemoryChatStores({
    people: [VIKRAM, ANNA, SAM, EVE],
    now: () => new Date((t += 1000)),
    canContact: () => !blocked,
  });
  const asked: Parameters<ChatTranslator["translate"]>[0][] = [];
  const takes: number[] = [];
  const budget: Pick<RateLimitStore, "take"> = {
    take: (_key, _max, _window, cost = 1) => {
      takes.push(cost);
      return Promise.resolve(left);
    },
  };
  const fake: ChatTranslator = {
    translate: (input) => {
      asked.push(input);
      return Promise.resolve(`uz:${input.text}`);
    },
  };
  const send = createSendMessage({
    ...stores,
    budget,
    translator: configured ? (translator ?? fake) : undefined,
    onSent: (sent) => {
      notified.push(sent);
      return Promise.resolve();
    },
  });
  return {
    send,
    stores,
    asked,
    takes,
    notified,
    block: () => {
      blocked = true;
    },
  };
}

describe("send a message", () => {
  it("saves it, translates it into the reader's language, and counts the characters", async () => {
    const { send, stores, asked, takes } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const { message, created } = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "See you at 7",
      clientId: id(1),
    });
    expect(created).toBe(true);
    expect(message).toMatchObject({
      body: "See you at 7",
      lang: "en",
      translation: "uz:See you at 7",
      translationLang: "uz",
      translationStatus: "done",
    });
    expect(asked[0]).toMatchObject({ from: "en", to: "uz" });
    expect(takes).toEqual([12]);
  });

  it("passes earlier messages, oldest first, as context", async () => {
    const { send, stores, asked } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    await send({ senderId: VIKRAM.id, conversationId: chat, text: "one", clientId: id(1) });
    await send({ senderId: VIKRAM.id, conversationId: chat, text: "two", clientId: id(2) });
    await send({ senderId: VIKRAM.id, conversationId: chat, text: "three", clientId: id(3) });
    expect(asked[2]?.history).toEqual(["one", "two"]);
  });

  it("context is capped at 1,000 characters, newest kept, so uncharged text stays small", async () => {
    const { send, stores, asked } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    for (const n of [1, 2, 3]) {
      await send({
        senderId: VIKRAM.id,
        conversationId: chat,
        text: String(n).repeat(600),
        clientId: id(n),
      });
    }
    await send({ senderId: VIKRAM.id, conversationId: chat, text: "Hi", clientId: id(4) });
    const history = asked[3]?.history ?? [];
    expect(history.join("").length).toBeLessThanOrEqual(1000);
    expect(history.at(-1)).toBe("3".repeat(600));
  });

  it("the same client id again returns the first message and translates nothing more", async () => {
    const { send, stores, asked } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const first = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    const again = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    expect(again).toEqual({ message: first.message, created: false });
    expect(asked).toHaveLength(1);
  });

  it("the reader is notified once, with the translated message", async () => {
    const { send, stores, notified } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const input = { senderId: VIKRAM.id, conversationId: chat, text: "Hi", clientId: id(1) };
    await send(input);
    await send(input);
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({ recipientId: ANNA.id, message: { translation: "uz:Hi" } });
  });

  it("two people who speak the same language skip translation", async () => {
    const { send, stores, asked } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, SAM.id);
    const { message } = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    expect(message.translationStatus).toBe("none");
    expect(asked).toHaveLength(0);
  });

  it("a failed translation still sends the message, marked failed", async () => {
    const broken: ChatTranslator = { translate: () => Promise.reject(new Error("Claude is down")) };
    const { send, stores } = setup({ translator: broken });
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const { message } = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    expect(message).toMatchObject({ body: "Hi", translation: null, translationStatus: "failed" });
  });

  it("without Claude configured, messages between languages arrive untranslated", async () => {
    const { send, stores } = setup({ configured: false });
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const { message } = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    expect(message.translationStatus).toBe("failed");
  });

  it("with the daily budget used up, the message arrives untranslated", async () => {
    const { send, stores, asked } = setup({ left: -1 });
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    const { message } = await send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    expect(message.translationStatus).toBe("failed");
    expect(asked).toHaveLength(0);
  });

  it("someone outside the chat gets 404", async () => {
    const { send, stores } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    await expect(
      send({ senderId: EVE.id, conversationId: chat, text: "Hi", clientId: id(1) }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("sending to someone blocked either way is 403 and nobody is notified", async () => {
    const { send, stores, notified, block } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    block();
    await expect(
      send({ senderId: ANNA.id, conversationId: chat, text: "Hi", clientId: id(9) }),
    ).rejects.toMatchObject({ status: 403, message: "You can't message this person" });
    expect(notified).toEqual([]);
  });
});
