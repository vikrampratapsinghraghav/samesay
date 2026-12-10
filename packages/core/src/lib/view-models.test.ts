import type { PublicConversation, PublicMessage } from "@samesay/contracts";
import { describe, expect, it } from "vitest";
import { bubbleFrom, callRowFrom, chatRowFrom } from "./view-models.ts";

const ME = "00000000-0000-4000-8000-000000000001";
const THEM = "00000000-0000-4000-8000-000000000011";
const ID = "00000000-0000-4000-8000-000000000099";

const message = (over: Partial<PublicMessage> = {}): PublicMessage => ({
  id: ID,
  conversationId: ID,
  senderId: THEM,
  clientId: ID,
  body: "Salom",
  lang: "uz",
  translation: "Hello",
  translationLang: "en",
  translationStatus: "done",
  createdAt: "2026-12-02T09:30:00.000Z",
  ...over,
});
const noTicks = { lastDeliveredAt: null, lastReadAt: null };

describe("bubbleFrom", () => {
  it("shows their message in my language with what they wrote under it", () => {
    expect(bubbleFrom(message(), ME, noTicks)).toEqual({
      side: "theirs",
      text: "Hello",
      original: "Salom",
      originalLanguage: "Oʻzbekcha",
    });
  });

  it("shows the original and a loading line while it's being translated", () => {
    const props = bubbleFrom(
      message({ translation: null, translationStatus: "pending" }),
      ME,
      noTicks,
    );
    expect(props).toMatchObject({ side: "theirs", original: "Salom", translating: true });
  });

  it("shows what I wrote, what they read, and read ticks", () => {
    const mine = message({
      senderId: ME,
      body: "Hi",
      lang: "en",
      translation: "Salom",
      translationLang: "uz",
    });
    expect(
      bubbleFrom(mine, ME, { lastDeliveredAt: null, lastReadAt: "2026-12-02T10:00:00.000Z" }),
    ).toEqual({
      side: "mine",
      text: "Hi",
      original: "Salom",
      originalLanguage: "Oʻzbekcha",
      status: "read",
    });
  });

  it("marks a message the app couldn't send as failed, and one in flight as pending", () => {
    const mine = message({ senderId: ME });
    expect(bubbleFrom({ ...mine, local: "unsent" }, ME, noTicks)).toMatchObject({
      status: "failed",
    });
    expect(bubbleFrom({ ...mine, local: "sending" }, ME, noTicks)).toMatchObject({
      status: "pending",
    });
  });

  it("drops the second line when translation is switched off", () => {
    expect(bubbleFrom(message(), ME, noTicks, false)).toEqual({ side: "theirs", text: "Salom" });
  });
});

const conversation = (over: Partial<PublicConversation> = {}): PublicConversation => ({
  id: ID,
  other: { id: THEM, name: "Dad", username: "dad", lang: "uz", lastSeenAt: null },
  lastMessage: { id: ID, senderId: THEM, body: "Salom", translation: "Hello" },
  lastCall: null,
  lastAt: new Date().toISOString(),
  unread: 2,
  otherDeliveredAt: null,
  otherReadAt: null,
  ...over,
});

describe("chatRowFrom / callRowFrom", () => {
  it("previews their last message in my language, mine as written", () => {
    expect(chatRowFrom(conversation(), ME)).toMatchObject({
      name: "Dad",
      last: { text: "Hello", own: false },
      unread: 2,
    });
    const mine = conversation({
      lastMessage: { id: ID, senderId: ME, body: "Hi", translation: "Salom" },
      unread: 0,
    });
    expect(chatRowFrom(mine, ME)).toMatchObject({ last: { text: "Hi", own: true } });
    expect(chatRowFrom(mine, ME)).not.toHaveProperty("unread");
  });

  it("tells incoming, outgoing, missed and unanswered calls apart", () => {
    const other = { id: THEM, name: "Dad", username: "dad", lang: "uz", lastSeenAt: null };
    const call = (
      callerId: string,
      calleeId: string,
      state: "ended" | "missed",
      seconds: number | null,
    ) => ({
      call: {
        id: ID,
        code: "c-abcdefabcdef",
        conversationId: ID,
        callerId,
        calleeId,
        type: "video" as const,
        state,
        createdAt: "2026-12-02T09:30:00.000Z",
        ringExpiresAt: "2026-12-02T09:30:45.000Z",
        answeredAt: null,
        callerJoinedAt: null,
        calleeJoinedAt: null,
        endedAt: null,
        seconds,
      },
      other,
    });
    expect(callRowFrom(call(THEM, ME, "ended", 1440), ME)).toMatchObject({
      direction: "incoming",
      duration: "24 min",
    });
    expect(callRowFrom(call(THEM, ME, "missed", null), ME)).toMatchObject({ direction: "missed" });
    expect(callRowFrom(call(ME, THEM, "ended", 480), ME)).toMatchObject({
      direction: "outgoing",
      duration: "8 min",
    });
    expect(callRowFrom(call(ME, THEM, "missed", null), ME)).toMatchObject({
      direction: "no-answer",
      media: "video",
    });
  });
});

describe("bubbleFrom: a translation that failed", () => {
  it("offers Try again on my message, saying it wasn't translated", () => {
    const view = bubbleFrom(
      message({ senderId: ME, translation: null, translationStatus: "failed" }),
      ME,
      noTicks,
    );
    expect(view).toMatchObject({ side: "mine", status: "failed", failedLabel: "Not translated" });
  });

  it("an unsent message still says Not sent", () => {
    const view = bubbleFrom(
      { ...message({ senderId: ME, translationStatus: "pending" }), local: "unsent" as const },
      ME,
      noTicks,
    );
    expect(view).toMatchObject({ status: "failed" });
    expect(view).not.toHaveProperty("failedLabel");
  });
});
