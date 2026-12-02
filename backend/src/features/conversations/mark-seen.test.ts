import { describe, expect, it } from "vitest";
import { createMemoryChatStores } from "../../data/memory-chat-stores.js";
import { createMarkSeen } from "./mark-seen.js";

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
const NOW = new Date("2026-12-01T12:00:00Z");

async function setup() {
  const stores = createMemoryChatStores({
    people: [VIKRAM, ANNA, EVE],
    now: () => new Date(NOW.getTime() - 60_000),
  });
  const chat = await stores.conversations.open(VIKRAM.id, ANNA.id);
  await stores.messages.insert({
    conversationId: chat,
    senderId: VIKRAM.id,
    clientId: "d0000000-0000-4000-8000-000000000001",
    body: "Hi",
    lang: "en",
    translationStatus: "none",
  });
  const unread = async () => (await stores.conversations.list(ANNA.id))[0]?.unread;
  return { mark: createMarkSeen({ ...stores, now: () => NOW }), chat, unread };
}

describe("delivered and read ticks", () => {
  it("reading up to now clears the unread count", async () => {
    const { mark, chat, unread } = await setup();
    expect(await unread()).toBe(1);
    await mark({ userId: ANNA.id, conversationId: chat, kind: "read", upTo: NOW });
    expect(await unread()).toBe(0);
  });

  it("delivered alone leaves the message unread", async () => {
    const { mark, chat, unread } = await setup();
    await mark({ userId: ANNA.id, conversationId: chat, kind: "delivered", upTo: NOW });
    expect(await unread()).toBe(1);
  });

  it("a time in the future counts as now, and a mark never moves back", async () => {
    const { mark, chat, unread } = await setup();
    await mark({
      userId: ANNA.id,
      conversationId: chat,
      kind: "read",
      upTo: new Date("2030-01-01T00:00:00Z"),
    });
    await mark({
      userId: ANNA.id,
      conversationId: chat,
      kind: "read",
      upTo: new Date("2020-01-01T00:00:00Z"),
    });
    expect(await unread()).toBe(0);
  });

  it("someone outside the chat gets 404", async () => {
    const { mark, chat } = await setup();
    await expect(
      mark({ userId: EVE.id, conversationId: chat, kind: "read", upTo: NOW }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
