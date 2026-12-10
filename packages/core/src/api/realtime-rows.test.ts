import { describe, expect, it } from "vitest";
import { callFromRow, memberFromRow, messageFromRow } from "./realtime-rows.ts";

const uuid = "00000000-0000-4000-8000-000000000001";

describe("Realtime rows", () => {
  it("turns a messages row into a PublicMessage", () => {
    const message = messageFromRow({
      id: uuid,
      conversation_id: uuid,
      sender_id: uuid,
      client_id: uuid,
      body: "Salom",
      lang: "uz",
      translation: "Hello",
      translation_lang: "en",
      translation_status: "done",
      created_at: "2026-12-02 09:30:00+00",
    });
    expect(message).toMatchObject({
      body: "Salom",
      translationStatus: "done",
      createdAt: "2026-12-02T09:30:00.000Z",
    });
  });

  it("drops a row that breaks the contract", () => {
    expect(messageFromRow({ id: uuid })).toBeNull();
  });

  it("reads tick updates", () => {
    expect(
      memberFromRow({
        conversation_id: uuid,
        user_id: uuid,
        last_delivered_at: "2026-12-02T09:30:00Z",
        last_read_at: null,
      }),
    ).toEqual({
      conversationId: uuid,
      userId: uuid,
      lastDeliveredAt: "2026-12-02T09:30:00.000Z",
      lastReadAt: null,
    });
  });

  it("turns a calls row into a PublicCall", () => {
    const call = callFromRow({
      id: uuid,
      code: "c-abcdefabcdef",
      conversation_id: uuid,
      caller_id: uuid,
      callee_id: uuid,
      type: "video",
      state: "ringing",
      created_at: "2026-12-02T09:30:00Z",
      ring_expires_at: "2026-12-02T09:30:45Z",
      answered_at: null,
      caller_joined_at: null,
      callee_joined_at: null,
      ended_at: null,
      seconds: null,
    });
    expect(call).toMatchObject({ type: "video", state: "ringing", conversationId: uuid });
  });
});
