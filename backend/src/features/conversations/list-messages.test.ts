import { describe, expect, it } from "vitest";
import type { StoredCall } from "../../data/call-store.js";
import { createMemoryChatStores } from "../../data/memory-chat-stores.js";
import { createListMessages, type TimelineEntry } from "./list-messages.js";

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
  lang: "en",
};
const EVE = {
  id: "e0000000-0000-4000-8000-000000000001",
  name: "Eve",
  username: "eve",
  lang: "en",
};
const T0 = Date.parse("2026-12-01T12:00:00Z");

async function setup() {
  let t = T0;
  const stores = createMemoryChatStores({
    people: [VIKRAM, ANNA, EVE],
    now: () => new Date((t += 1000)),
  });
  const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
  for (const [n, body] of ["one", "two", "three"].entries()) {
    await stores.messages.insert({
      conversationId: chat,
      senderId: VIKRAM.id,
      clientId: `d0000000-0000-4000-8000-00000000000${String(n)}`,
      body,
      lang: "en",
      translationStatus: "none",
    });
  }
  // A call between "one" (T0+2s) and "two" (T0+3s).
  const call = { id: "call-1", createdAt: new Date(T0 + 2500) } as StoredCall;
  const calls = {
    listByConversation: (_id: string, cursor: { before?: Date; after?: Date }) =>
      Promise.resolve(
        [call].filter(
          (c) =>
            (!cursor.before || c.createdAt < cursor.before) &&
            (!cursor.after || c.createdAt > cursor.after),
        ),
      ),
  };
  return { list: createListMessages({ ...stores, calls }), chat };
}

const label = (e: TimelineEntry) => (e.kind === "message" ? e.message.body : e.call.id);

describe("a chat's timeline", () => {
  it("mixes messages and calls, newest first, `limit` at a time", async () => {
    const { list, chat } = await setup();
    const page = await list({ userId: ANNA.id, conversationId: chat, limit: 3 });
    expect(page.map(label)).toEqual(["three", "two", "call-1"]);
  });

  it("`before` gives the older page", async () => {
    const { list, chat } = await setup();
    const page = await list({
      userId: ANNA.id,
      conversationId: chat,
      limit: 10,
      before: new Date(T0 + 3000),
    });
    expect(page.map(label)).toEqual(["call-1", "one"]);
  });

  it("`after` catches up oldest first", async () => {
    const { list, chat } = await setup();
    const page = await list({
      userId: ANNA.id,
      conversationId: chat,
      limit: 10,
      after: new Date(T0 + 2000),
    });
    expect(page.map(label)).toEqual(["call-1", "two", "three"]);
  });

  it("someone outside the chat gets 404", async () => {
    const { list, chat } = await setup();
    await expect(list({ userId: EVE.id, conversationId: chat, limit: 10 })).rejects.toMatchObject({
      status: 404,
    });
  });
});
