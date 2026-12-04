import { publicConversationSchema, publicMessageSchema } from "@samesay/contracts";
import { describe, expect, it } from "vitest";
import { toPublicConversation, toPublicMessage } from "./chat-view.js";

const AT = new Date("2026-12-01T12:00:00Z");

describe("what apps see of chats", () => {
  it("a message matches the shared PublicMessage shape", () => {
    const message = toPublicMessage({
      id: "d0000000-0000-4000-8000-000000000001",
      conversationId: "f0000000-0000-4000-8000-000000000001",
      senderId: "a0000000-0000-4000-8000-000000000001",
      clientId: "c0000000-0000-4000-8000-000000000001",
      body: "See you at 7",
      lang: "en",
      translation: "Soat 7 da ko'rishamiz",
      translationLang: "uz",
      translationStatus: "done",
      createdAt: AT,
    });
    expect(publicMessageSchema.parse(message)).toEqual(message);
    expect(message.createdAt).toBe("2026-12-01T12:00:00.000Z");
  });

  it("a chat-list row matches the shared PublicConversation shape", () => {
    const row = toPublicConversation({
      conversationId: "f0000000-0000-4000-8000-000000000001",
      other: {
        id: "b0000000-0000-4000-8000-000000000001",
        name: "Anna",
        username: "anna",
        lang: "uz",
        lastSeenAt: null,
      },
      lastMessage: null,
      lastCall: {
        type: "video",
        state: "missed",
        callerId: "a0000000-0000-4000-8000-000000000001",
      },
      lastAt: AT,
      unread: 2,
      otherDeliveredAt: AT,
      otherReadAt: null,
    });
    expect(publicConversationSchema.parse(row)).toEqual(row);
  });
});
