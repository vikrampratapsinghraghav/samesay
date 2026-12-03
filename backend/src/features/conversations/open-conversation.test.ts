import { describe, expect, it } from "vitest";
import { createMemoryBlockStore } from "../../data/memory-block-store.js";
import { createMemoryChatStores } from "../../data/memory-chat-stores.js";
import { createFindPerson, createOpenConversation } from "./open-conversation.js";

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

function setup() {
  const blocks = createMemoryBlockStore({ people: [VIKRAM.id, ANNA.id] });
  const stores = createMemoryChatStores({
    people: [VIKRAM, ANNA],
    now: () => new Date("2026-12-01T12:00:00Z"),
    canContact: blocks.canContact,
  });
  return {
    find: (username: string) => createFindPerson({ ...stores, blocks })(VIKRAM.id, username),
    findAs: createFindPerson({ ...stores, blocks }),
    open: createOpenConversation({ ...stores, blocks }),
    blocks,
  };
}

describe("find someone and open a chat", () => {
  it("finds a person by exact username, any case", async () => {
    await expect(setup().find("Anna")).resolves.toEqual({
      id: ANNA.id,
      name: "Anna",
      username: "anna",
      lang: "uz",
      lastSeenAt: null,
    });
  });

  it("an unknown username is 404", async () => {
    await expect(setup().find("nobody")).rejects.toMatchObject({ status: 404 });
  });

  it("opening from either side gives the same chat", async () => {
    const { open } = setup();
    const mine = await open({ userId: VIKRAM.id, username: "anna" });
    const theirs = await open({ userId: ANNA.id, username: "vikram" });
    expect(mine.conversationId).toBe(theirs.conversationId);
    expect(mine.other.id).toBe(ANNA.id);
  });

  it("nobody can start a chat with themselves", async () => {
    await expect(setup().open({ userId: VIKRAM.id, username: "vikram" })).rejects.toMatchObject({
      status: 400,
    });
  });

  it("someone who blocked you looks like nobody (404); you can still find someone you blocked", async () => {
    const { findAs, blocks } = setup();
    await blocks.block(ANNA.id, VIKRAM.id);
    await expect(findAs(VIKRAM.id, "anna")).rejects.toMatchObject({ status: 404 });
    await expect(findAs(ANNA.id, "vikram")).resolves.toMatchObject({ id: VIKRAM.id });
  });

  it("opening a new chat when either side blocked is 404", async () => {
    const { open, blocks } = setup();
    await blocks.block(VIKRAM.id, ANNA.id);
    await expect(open({ userId: VIKRAM.id, username: "anna" })).rejects.toMatchObject({
      status: 404,
    });
    await expect(open({ userId: ANNA.id, username: "vikram" })).rejects.toMatchObject({
      status: 404,
    });
  });
});
