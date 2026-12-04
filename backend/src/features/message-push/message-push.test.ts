import { describe, expect, it } from "vitest";
import type { StoredCall } from "../../data/call-store.js";
import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import type { StoredMessage } from "../../data/message-store.js";
import { createLogger } from "../../lib/logger.js";
import type { ApnsSender } from "../../services/apns.js";
import type { PushResult } from "../../services/push.js";
import type { FcmSender } from "../../services/fcm.js";
import { createMessagePush, createMissedCallPush } from "./message-push.js";

const NOW = new Date("2026-12-01T12:00:00Z");
const MESSAGE: StoredMessage = {
  id: "m1",
  conversationId: "chat-1",
  senderId: "vikram",
  clientId: "c1",
  body: "See you at 7",
  lang: "en",
  translation: "Soat 7 da ko'rishamiz",
  translationLang: "uz",
  translationStatus: "done",
  createdAt: NOW,
};
const token = (deviceId: string, kind: DeviceToken["kind"]): DeviceToken => ({
  token: `${deviceId}-${kind}`,
  userId: "anna",
  deviceId,
  platform: kind === "fcm" ? "android" : "ios",
  kind,
  environment: "production",
});

function setup({
  apnsResult = { outcome: "sent" },
  failDevices = false,
}: { apnsResult?: PushResult; failDevices?: boolean } = {}) {
  const apnsSent: Parameters<ApnsSender["send"]>[0][] = [];
  const fcmSent: Parameters<FcmSender["send"]>[0][] = [];
  const dropped: string[] = [];
  const logs: Record<string, unknown>[] = [];
  const devices: DeviceStore = {
    register: () => Promise.resolve(),
    remove: () => Promise.resolve(),
    drop: (t) => {
      dropped.push(t);
      return Promise.resolve();
    },
    forUser: () =>
      failDevices
        ? Promise.reject(new Error("db down"))
        : Promise.resolve([
            token("iphone", "voip"),
            token("iphone", "apns"),
            token("pixel", "fcm"),
          ]),
  };
  const notify = createMessagePush({
    devices,
    names: { displayName: () => Promise.resolve("Vikram") },
    apns: {
      send: (push) => {
        apnsSent.push(push);
        return Promise.resolve(apnsResult);
      },
    },
    fcm: {
      send: (push) => {
        fcmSent.push(push);
        return Promise.resolve({ outcome: "sent" });
      },
    },
    logger: createLogger({
      level: "debug",
      write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
    }),
    now: () => NOW,
  });
  return { notify, apnsSent, fcmSent, dropped, logs };
}

describe("message push", () => {
  it("notifies the reader's phones in their language; the VoIP ringing token is left alone", async () => {
    const { notify, apnsSent, fcmSent } = setup();
    await notify({ recipientId: "anna", message: MESSAGE });
    expect(apnsSent).toEqual([
      expect.objectContaining({
        token: "iphone-apns",
        kind: "alert",
        payload: expect.objectContaining({
          aps: {
            alert: { title: "Vikram", body: "Soat 7 da ko'rishamiz" },
            sound: "default",
            "thread-id": "chat-1",
          },
          event: "message",
          messageId: "m1",
        }) as unknown,
      }),
    ]);
    expect(fcmSent).toEqual([
      expect.objectContaining({
        token: "pixel-fcm",
        notification: { title: "Vikram", body: "Soat 7 da ko'rishamiz", tag: "chat-1" },
        data: { event: "message", conversationId: "chat-1", messageId: "m1" },
      }),
    ]);
  });

  it("an untranslated message shows as written, and long text is cut short", async () => {
    const { notify, fcmSent } = setup();
    await notify({
      recipientId: "anna",
      message: {
        ...MESSAGE,
        translation: null,
        translationStatus: "failed",
        body: "x".repeat(500),
      },
    });
    const body = fcmSent[0]?.notification?.body ?? "";
    expect(body).toHaveLength(200);
    expect(body.endsWith("…")).toBe(true);
  });

  it("a token Apple no longer knows is forgotten", async () => {
    const { notify, dropped } = setup({ apnsResult: { outcome: "gone" } });
    await notify({ recipientId: "anna", message: MESSAGE });
    expect(dropped).toEqual(["iphone-apns"]);
  });

  it("a refused push is logged with Apple's reason", async () => {
    const { notify, logs } = setup({ apnsResult: { outcome: "failed", reason: "BadTopic" } });
    await notify({ recipientId: "anna", message: MESSAGE });
    expect(logs.find((l) => l["level"] === "warn")).toMatchObject({
      messageId: "m1",
      reason: "BadTopic",
    });
  });

  it("never rejects: a failure is logged with the message id only", async () => {
    const { notify, logs } = setup({ failDevices: true });
    await expect(notify({ recipientId: "anna", message: MESSAGE })).resolves.toBeUndefined();
    const line = logs.find((l) => l["msg"] === "message push failed");
    expect(line).toMatchObject({ messageId: "m1" });
    expect(JSON.stringify(line)).not.toContain("See you");
  });
});

const CALL: StoredCall = {
  id: "call-1",
  code: "c-aaaaaaaaaaaa",
  conversationId: "chat-1",
  callerId: "vikram",
  calleeId: "anna",
  type: "audio",
  state: "missed",
  createdAt: NOW,
  ringExpiresAt: NOW,
  answeredAt: null,
  callerJoinedAt: null,
  calleeJoinedAt: null,
  endedAt: NOW,
  seconds: null,
};

function missedSetup({ lang = "uz", failDevices = false } = {}) {
  const fcmSent: Parameters<FcmSender["send"]>[0][] = [];
  const apnsSent: Parameters<ApnsSender["send"]>[0][] = [];
  const logs: Record<string, unknown>[] = [];
  const forUser: string[] = [];
  const missed = createMissedCallPush({
    devices: {
      register: () => Promise.resolve(),
      remove: () => Promise.resolve(),
      drop: () => Promise.resolve(),
      forUser: (id) => {
        forUser.push(id);
        return failDevices
          ? Promise.reject(new Error("db down"))
          : Promise.resolve([
              token("iphone", "voip"),
              token("iphone", "apns"),
              token("pixel", "fcm"),
            ]);
      },
    },
    profiles: {
      displayName: () => Promise.resolve("Vikram"),
      languages: (ids) =>
        Promise.resolve(ids.map((userId) => ({ userId, lang, voiceId: null, isGuest: false }))),
    },
    apns: {
      send: (push) => {
        apnsSent.push(push);
        return Promise.resolve({ outcome: "sent" });
      },
    },
    fcm: {
      send: (push) => {
        fcmSent.push(push);
        return Promise.resolve({ outcome: "sent" });
      },
    },
    logger: createLogger({
      level: "debug",
      write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
    }),
    now: () => NOW,
  });
  return { missed, fcmSent, apnsSent, logs, forUser };
}

describe("missed-call push", () => {
  it("tells the callee's phones who called, in the callee's language", async () => {
    const { missed, fcmSent, apnsSent, forUser } = missedSetup();
    await missed(CALL);
    expect(forUser).toEqual(["anna"]);
    expect(fcmSent).toEqual([
      expect.objectContaining({
        token: "pixel-fcm",
        notification: { title: "Vikram", body: "Javobsiz qo'ng'iroq", tag: "chat-1" },
        data: { event: "missed-call", callId: "call-1", conversationId: "chat-1" },
      }),
    ]);
    expect(apnsSent).toEqual([
      expect.objectContaining({
        token: "iphone-apns",
        kind: "alert",
        payload: expect.objectContaining({
          aps: {
            alert: { title: "Vikram", body: "Javobsiz qo'ng'iroq" },
            sound: "default",
            "thread-id": "chat-1",
          },
          event: "missed-call",
          callId: "call-1",
        }) as unknown,
      }),
    ]);
  });

  it("an unknown language falls back to English", async () => {
    const { missed, fcmSent } = missedSetup({ lang: "fr" });
    await missed(CALL);
    expect(fcmSent[0]?.notification?.body).toBe("Missed call");
  });

  it("only a call that rang out unanswered counts", async () => {
    const { missed, forUser } = missedSetup();
    await missed({ ...CALL, state: "declined" });
    await missed({ ...CALL, state: "ended" });
    await missed({ ...CALL, answeredAt: NOW }); // answered, but nobody joined in time
    expect(forUser).toEqual([]);
  });

  it("never rejects: a failure is logged with the call id", async () => {
    const { missed, logs } = missedSetup({ failDevices: true });
    await expect(missed(CALL)).resolves.toBeUndefined();
    expect(logs.find((l) => l["msg"] === "missed-call push failed")).toMatchObject({
      callId: "call-1",
    });
  });
});
