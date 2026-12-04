import { describe, expect, it } from "vitest";
import { createMemoryChatStores } from "../../data/memory-chat-stores.js";
import type { StoredMessage } from "../../data/message-store.js";
import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { ChatTranslator } from "../../services/chat-translate.js";
import { createLogger } from "../../lib/logger.js";
import { createRetryTranslation, createSendMessage, createSweepPending } from "./send-message.js";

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
  spamLeft = 29,
  translationOn = () => Promise.resolve(true),
}: {
  translator?: ChatTranslator;
  configured?: boolean;
  left?: number;
  spamLeft?: number;
  translationOn?: () => Promise<boolean>;
} = {}) {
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
  const spamKeys: [string, number, number][] = [];
  const budget: Pick<RateLimitStore, "take"> = {
    take: (key, max, window, cost = 1) => {
      if (key.startsWith("chat-spam:")) {
        spamKeys.push([key, max, window]);
        return Promise.resolve(spamLeft);
      }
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
    translationOn,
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
    spamKeys,
    block: () => {
      blocked = true;
    },
  };
}

describe("send a message", () => {
  it("translation switched off (or unknown): the message arrives untranslated, nothing spent", async () => {
    for (const translationOn of [
      () => Promise.resolve(false),
      () => Promise.reject(new Error("db down")),
    ]) {
      const { send, stores, asked, takes } = setup({ translationOn });
      const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
      const { message } = await send({
        senderId: VIKRAM.id,
        conversationId: chat,
        text: "See you at 7",
        clientId: id(1),
      });
      expect(message.translationStatus).toBe("failed");
      expect(asked).toEqual([]);
      expect(takes).toEqual([]);
    }
  });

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

  it("counts each send per sender and chat: 30 a minute", async () => {
    const { send, stores, spamKeys } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    await send({ senderId: VIKRAM.id, conversationId: chat, text: "Hi", clientId: id(1) });
    expect(spamKeys).toEqual([[`chat-spam:${chat}:${VIKRAM.id}`, 30, 60]]);
  });

  it("the 31st message in a minute in one chat is 429 and isn't saved", async () => {
    const { send, stores, notified } = setup({ spamLeft: -1 });
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    await expect(
      send({ senderId: VIKRAM.id, conversationId: chat, text: "Hi", clientId: id(1) }),
    ).rejects.toMatchObject({
      status: 429,
      message: "You're sending messages too fast. Wait a moment",
    });
    expect(await stores.messages.page(chat, { limit: 10 })).toEqual([]);
    expect(notified).toEqual([]);
  });

  it("a resend of a saved message still gets the original back when over the limit", async () => {
    const ctx = setup();
    const chat = await ctx.stores.conversations.open(VIKRAM.id, ANNA.id);
    const first = await ctx.send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "Hi",
      clientId: id(1),
    });
    const limited = createSendMessage({
      ...ctx.stores,
      budget: { take: () => Promise.resolve(-1) },
      translator: undefined,
    });
    await expect(
      limited({ senderId: VIKRAM.id, conversationId: chat, text: "Hi", clientId: id(1) }),
    ).resolves.toEqual({ message: first.message, created: false });
  });

  it("strangers get 404 before anything is counted", async () => {
    const { send, stores, spamKeys } = setup();
    const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
    await expect(
      send({ senderId: EVE.id, conversationId: chat, text: "Hi", clientId: id(1) }),
    ).rejects.toMatchObject({ status: 404 });
    expect(spamKeys).toEqual([]);
  });
});

describe("retry a failed translation", () => {
  async function failedMessage() {
    const failing: ChatTranslator = { translate: () => Promise.reject(new Error("Claude down")) };
    const ctx = setup({ translator: failing });
    const chat = await ctx.stores.conversations.open(VIKRAM.id, ANNA.id);
    const { message } = await ctx.send({
      senderId: VIKRAM.id,
      conversationId: chat,
      text: "See you at 7",
      clientId: id(1),
    });
    expect(message.translationStatus).toBe("failed");
    const working: ChatTranslator = { translate: ({ text }) => Promise.resolve(`uz:${text}`) };
    const retry = createRetryTranslation({
      ...ctx.stores,
      budget: { take: () => Promise.resolve(100) },
      translator: working,
    });
    return { ...ctx, chat, message, retry };
  }

  it("translates a failed message again", async () => {
    const { retry, chat, message } = await failedMessage();
    const again = await retry({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id });
    expect(again).toMatchObject({ translationStatus: "done", translation: "uz:See you at 7" });
  });

  it("a retry that can't go on puts the message back to failed, so it can be retried later", async () => {
    const { chat, message, stores } = await failedMessage();
    const broken = createRetryTranslation({
      ...stores,
      profiles: { languages: () => Promise.reject(new Error("db down")) },
      budget: { take: () => Promise.resolve(100) },
      translator: { translate: ({ text }) => Promise.resolve(`uz:${text}`) },
    });
    await expect(
      broken({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id }),
    ).rejects.toThrow("db down");
    expect((await stores.messages.find(message.id))?.translationStatus).toBe("failed");
  });

  it("only the sender can retry; others and other chats get 404", async () => {
    const { retry, chat, message, stores } = await failedMessage();
    await expect(
      retry({ senderId: ANNA.id, conversationId: chat, messageId: message.id }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      retry({ senderId: EVE.id, conversationId: chat, messageId: message.id }),
    ).rejects.toMatchObject({ status: 404 });
    const other = await stores.conversations.open(VIKRAM.id, SAM.id);
    await expect(
      retry({ senderId: VIKRAM.id, conversationId: other, messageId: message.id }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("a translated message comes back as it is", async () => {
    const { retry, chat, message } = await failedMessage();
    await retry({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id });
    const again = await retry({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id });
    expect(again.translationStatus).toBe("done");
  });

  it("two taps at once: the second gets 409", async () => {
    const { chat, message, stores } = await failedMessage();
    let release: () => void = () => undefined;
    const slow: ChatTranslator = {
      translate: ({ text }) =>
        new Promise((resolve) => {
          release = () => {
            resolve(`uz:${text}`);
          };
        }),
    };
    const retry = createRetryTranslation({
      ...stores,
      budget: { take: () => Promise.resolve(100) },
      translator: slow,
    });
    const first = retry({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id });
    await new Promise((r) => setTimeout(r, 0));
    await expect(
      retry({ senderId: VIKRAM.id, conversationId: chat, messageId: message.id }),
    ).rejects.toMatchObject({ status: 409 });
    release();
    await expect(first).resolves.toMatchObject({ translationStatus: "done" });
  });
});

describe("sweep stale translations", () => {
  it("fails messages pending for over 5 minutes and logs how many", async () => {
    const asked: Date[] = [];
    const logs: Record<string, unknown>[] = [];
    const sweep = createSweepPending({
      messages: {
        failStale: (before) => {
          asked.push(before);
          return Promise.resolve(3);
        },
      },
      now: () => new Date("2026-12-04T10:00:00Z"),
      logger: createLogger({
        level: "debug",
        write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
      }),
    });
    await expect(sweep()).resolves.toBe(3);
    expect(asked).toEqual([new Date("2026-12-04T09:55:00Z")]);
    expect(logs.find((l) => l["msg"] === "stale translations failed")).toMatchObject({ count: 3 });
  });
});
