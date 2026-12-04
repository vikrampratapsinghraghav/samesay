import { describe, expect, it } from "vitest";
import {
  TRANSLATOR_AGENT,
  callIdentity,
  publicCallSchema,
  publicConversationSchema,
  publicMessageSchema,
  timelineItemSchema,
  typingChannel,
  captionSchema,
  translationTrackName,
  translatorDispatchSchema,
  userIdOf,
  meSchema,
  appLanguageSchema,
  reportReasonSchema,
  blockedPeopleSchema,
  featuresSchema,
  myVoiceSchema,
  adminUsageSchema,
  adminAuditSchema,
  publicPersonSchema,
} from "./index.js";

describe("contracts", () => {
  it("names the translator agent", () => {
    expect(TRANSLATOR_AGENT).toBe("samesay-translator");
  });

  it("a dispatch carries two people and a budget", () => {
    const ok = {
      participants: [
        { userId: "a", lang: "en", voiceId: "v" },
        { userId: "b", lang: "uz", voiceId: null },
      ],
      limitSeconds: 600,
    };
    expect(translatorDispatchSchema.safeParse(ok).success).toBe(true);
    expect(translatorDispatchSchema.safeParse({ ...ok, limitSeconds: 10 }).success).toBe(false);
    expect(
      translatorDispatchSchema.safeParse({ ...ok, participants: ok.participants.slice(0, 1) })
        .success,
    ).toBe(false);
  });

  it("identities round-trip to the user id, including older user:device ones", () => {
    expect(userIdOf(callIdentity("u1"))).toBe("u1");
    expect(userIdOf("u1:iphone")).toBe("u1");
  });

  it("names each listener's translation track", () => {
    expect(translationTrackName("anna")).toBe("translation:anna");
  });

  it("captions may lack a translation", () => {
    expect(
      captionSchema.safeParse({ speaker: "a", original: "Hi", translated: null, lang: "en" })
        .success,
    ).toBe(true);
  });

  it("a public call has ISO dates and a known state", () => {
    const call = {
      id: "9b2c1f4e-0000-4000-8000-000000000001",
      code: "c-abcdefghjkmn",
      conversationId: "9b2c1f4e-0000-4000-8000-0000000000c1",
      callerId: "9b2c1f4e-0000-4000-8000-0000000000a1",
      calleeId: "9b2c1f4e-0000-4000-8000-0000000000b1",
      type: "audio",
      state: "ringing",
      createdAt: "2026-12-01T12:00:00.000Z",
      ringExpiresAt: "2026-12-01T12:00:45.000Z",
      answeredAt: null,
      callerJoinedAt: null,
      calleeJoinedAt: null,
      endedAt: null,
      seconds: null,
    };
    expect(publicCallSchema.safeParse(call).success).toBe(true);
    expect(publicCallSchema.safeParse({ ...call, state: "flying" }).success).toBe(false);
  });

  it("a message without a translation yet is pending, and timeline items say what they are", () => {
    const message = {
      id: "9b2c1f4e-0000-4000-8000-000000000001",
      conversationId: "9b2c1f4e-0000-4000-8000-0000000000c1",
      senderId: "9b2c1f4e-0000-4000-8000-0000000000a1",
      clientId: "9b2c1f4e-0000-4000-8000-0000000000d1",
      body: "See you at 7",
      lang: "en",
      translation: null,
      translationLang: null,
      translationStatus: "pending",
      createdAt: "2026-12-01T12:00:00.000Z",
    };
    expect(publicMessageSchema.safeParse(message).success).toBe(true);
    expect(timelineItemSchema.safeParse({ kind: "message", message }).success).toBe(true);
    expect(timelineItemSchema.safeParse({ kind: "message", call: message }).success).toBe(false);
  });

  it("a chat-list row says who placed the last call and how far the other person has read", () => {
    const row = {
      id: "f0000000-0000-4000-8000-000000000001",
      other: {
        id: "b0000000-0000-4000-8000-000000000001",
        name: "Anna",
        username: "anna",
        lang: "uz",
        lastSeenAt: "2026-12-03T10:00:00.000Z",
      },
      lastMessage: null,
      lastCall: {
        type: "audio",
        state: "missed",
        callerId: "b0000000-0000-4000-8000-000000000001",
      },
      lastAt: "2026-12-01T12:00:00.000Z",
      unread: 0,
      otherDeliveredAt: "2026-12-01T12:00:05.000Z",
      otherReadAt: null,
    };
    expect(publicConversationSchema.parse(row)).toEqual(row);
    expect(publicConversationSchema.safeParse({ ...row, otherReadAt: undefined }).success).toBe(
      false,
    );
  });

  it("names a chat's typing channel", () => {
    expect(typingChannel("c1")).toBe("typing:c1");
  });

  it("Me: your account, with a phone only for signed-in people", () => {
    const me = {
      id: "a1000000-0000-4000-8000-000000000001",
      name: "Vikram",
      username: "vikram",
      lang: "en",
      isGuest: false,
      hasVoice: false,
      usernameChangeableAt: null,
      phone: "+998901234567",
      translation: { callSecondsLeft: 7200, chatCharactersLeft: 20000 },
    };
    expect(meSchema.safeParse(me).success).toBe(true);
    expect(
      meSchema.safeParse({ ...me, translation: { callSecondsLeft: -1, chatCharactersLeft: 0 } })
        .success,
    ).toBe(false);
    expect(appLanguageSchema.options).toEqual(["en", "uz", "ru"]);
  });

  it("safety: report reasons and the block list", () => {
    expect(reportReasonSchema.options).toEqual(["spam", "abuse", "impersonation", "other"]);
    expect(blockedPeopleSchema.safeParse({ people: [] }).success).toBe(true);
  });

  it("a person says when they were last seen (iso or null)", () => {
    const anna = {
      id: "b0000000-0000-4000-8000-000000000001",
      name: "Anna",
      username: "anna",
      lang: "uz",
    };
    expect(publicPersonSchema.safeParse({ ...anna, lastSeenAt: null }).success).toBe(true);
    expect(
      publicPersonSchema.safeParse({ ...anna, lastSeenAt: "2026-12-03T10:00:00.000Z" }).success,
    ).toBe(true);
    expect(publicPersonSchema.safeParse(anna).success).toBe(false);
  });

  it("operations: feature switches and the admin views", () => {
    expect(
      featuresSchema.safeParse({ calls: true, translation: false, voiceCloning: true }).success,
    ).toBe(true);
    expect(featuresSchema.safeParse({ calls: "yes" }).success).toBe(false);
    const day = {
      day: "2026-12-03",
      newPeople: 1,
      activePeople: 2,
      messages: 3,
      translatedMessages: 2,
      calls: 1,
      answeredCalls: 1,
      callMinutes: 4,
      translatedCallMinutes: 4,
    };
    expect(adminUsageSchema.safeParse({ days: [day] }).success).toBe(true);
    expect(adminUsageSchema.safeParse({ days: [{ ...day, calls: -1 }] }).success).toBe(false);
    expect(
      adminAuditSchema.safeParse({
        entries: [
          {
            id: 1,
            adminId: "a4000000-0000-4000-8000-000000000001",
            action: "feature.set",
            target: "calls",
            details: { enabled: false },
            createdAt: "2026-12-03T10:00:00.000Z",
          },
        ],
      }).success,
    ).toBe(true);
  });

  it("your voice: processing, ready or failed, or null", () => {
    expect(myVoiceSchema.safeParse({ voice: null }).success).toBe(true);
    expect(
      myVoiceSchema.safeParse({
        voice: { status: "processing", createdAt: "2026-12-04T10:00:00.000Z" },
      }).success,
    ).toBe(true);
    expect(myVoiceSchema.safeParse({ voice: { status: "done", createdAt: "x" } }).success).toBe(
      false,
    );
  });
});
