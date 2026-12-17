import { afterEach, describe, expect, it, vi } from "vitest";
import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import { createLogger } from "../../lib/logger.js";
import type { ApnsSender } from "../../services/apns.js";
import type { PushResult } from "../../services/push.js";
import type { FcmSender } from "../../services/fcm.js";
import { createPushRinger } from "./push-ringer.js";

const NOW = new Date("2026-12-01T12:00:00Z");
const CALL = {
  callId: "call-1",
  code: "c-abcdefghjkmn",
  type: "video" as const,
  callerId: "vikram",
  calleeId: "anna",
  ringExpiresAt: new Date("2026-12-01T12:00:45Z"),
};
const device = (deviceId: string, platform: "ios" | "android"): DeviceToken => ({
  token: `${deviceId}-token`,
  userId: "anna",
  deviceId,
  platform,
  kind: platform === "ios" ? "voip" : "fcm",
  environment: "production",
});

function setup({
  apnsResult = { outcome: "sent" },
  failDevices = false,
  noApns = false,
}: { apnsResult?: PushResult; failDevices?: boolean; noApns?: boolean } = {}) {
  const apnsSent: Parameters<ApnsSender["send"]>[0][] = [];
  const fcmSent: Parameters<FcmSender["send"]>[0][] = [];
  const dropped: string[] = [];
  const logs: Record<string, unknown>[] = [];
  const devices: DeviceStore = {
    register: () => Promise.resolve(),
    remove: () => Promise.resolve(),
    drop: (token) => {
      dropped.push(token);
      return Promise.resolve();
    },
    forUser: () =>
      failDevices
        ? Promise.reject(new Error("db down"))
        : Promise.resolve([
            device("iphone", "ios"),
            device("ipad", "ios"),
            device("pixel", "android"),
            { ...device("iphone", "ios"), token: "iphone-notify", kind: "apns" },
          ]),
  };
  const ringer = createPushRinger({
    devices,
    names: {
      displayName: () => Promise.resolve("Vikram"),
      languages: () => Promise.resolve([]),
      translatedSecondsToday: () => Promise.resolve(0),
      findByUsername: () => Promise.resolve(null),
      findByPhone: () => Promise.resolve(null),
      search: () => Promise.resolve([]),
      touchLastSeen: () => Promise.resolve(),
      people: () => Promise.resolve([]),
    },
    ...(noApns
      ? {}
      : {
          apns: {
            send: (push: Parameters<ApnsSender["send"]>[0]) => {
              apnsSent.push(push);
              return Promise.resolve(apnsResult);
            },
          },
        }),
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
  return { ringer, apnsSent, fcmSent, dropped, logs };
}

describe("push ringer", () => {
  it("never rings through an iPhone's notification token (that one is for messages)", async () => {
    const { ringer, apnsSent } = setup();
    await ringer.ring(CALL);
    expect(apnsSent.map((p) => p.token)).not.toContain("iphone-notify");
  });

  it("rings every phone of the callee: iPhones by VoIP push, Androids by FCM", async () => {
    const { ringer, apnsSent, fcmSent } = setup();
    await ringer.ring(CALL);
    expect(apnsSent.map((p) => p.token)).toEqual(["iphone-token", "ipad-token"]);
    expect(apnsSent[0]).toMatchObject({
      environment: "production",
      expiresAt: CALL.ringExpiresAt,
      payload: {
        event: "ring",
        callId: "call-1",
        code: "c-abcdefghjkmn",
        type: "video",
        callerName: "Vikram",
      },
    });
    expect(fcmSent).toEqual([
      {
        token: "pixel-token",
        ttlSeconds: 45,
        data: {
          event: "ring",
          callId: "call-1",
          code: "c-abcdefghjkmn",
          type: "video",
          callerName: "Vikram",
        },
      },
    ]);
  });

  it("stop skips the phone that answered and reaches the rest", async () => {
    const { ringer, apnsSent, fcmSent } = setup();
    await ringer.stop(CALL, { exceptDevice: "iphone" });
    expect(apnsSent.map((p) => p.token)).toEqual(["ipad-token"]);
    expect(apnsSent[0]?.payload).toMatchObject({ event: "stop", callId: "call-1" });
    expect(fcmSent.map((p) => p.data["event"])).toEqual(["stop"]);
  });

  it("forgets tokens Apple says are gone, and logs it", async () => {
    const { ringer, dropped, logs } = setup({ apnsResult: { outcome: "gone" } });
    await ringer.ring(CALL);
    expect(dropped).toEqual(["iphone-token", "ipad-token"]);
    expect(logs.filter((l) => l["msg"] === "push token dropped")).toHaveLength(2);
    expect(JSON.stringify(logs)).not.toContain("iphone-token");
  });

  it("warns when an iPhone can't ring because Apple push isn't set up", async () => {
    const { ringer, logs } = setup({ noApns: true });
    await ringer.ring(CALL);
    expect(logs).toContainEqual(
      expect.objectContaining({ level: "warn", msg: "push not configured", platform: "ios" }),
    );
  });

  it("logs how many phones each ring reached, so a silent phone shows in the logs", async () => {
    const { ringer, logs } = setup();
    await ringer.ring(CALL);
    expect(logs).toContainEqual(
      expect.objectContaining({ msg: "ringing", callId: "call-1", event: "ring", phones: 3 }),
    );
  });

  it("never rejects: failures are logged and the call goes on", async () => {
    const failing = setup({ failDevices: true });
    await expect(failing.ringer.ring(CALL)).resolves.toBeUndefined();
    expect(failing.logs.some((l) => l["level"] === "error")).toBe(true);

    const pushFails = setup({ apnsResult: { outcome: "failed", reason: "BadTopic" } });
    await pushFails.ringer.ring(CALL);
    const warnings = pushFails.logs.filter((l) => l["level"] === "warn");
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toMatchObject({ callId: "call-1", reason: "BadTopic" });
  });

  it("a push that hangs never holds up the call for more than 4 seconds", async () => {
    vi.useFakeTimers();
    const logs: Record<string, unknown>[] = [];
    const ringer = createPushRinger({
      devices: {
        register: () => Promise.resolve(),
        remove: () => Promise.resolve(),
        drop: () => Promise.resolve(),
        forUser: () => new Promise(() => undefined),
      },
      names: {
        displayName: () => Promise.resolve("Vikram"),
        languages: () => Promise.resolve([]),
        translatedSecondsToday: () => Promise.resolve(0),
        findByUsername: () => Promise.resolve(null),
        findByPhone: () => Promise.resolve(null),
        search: () => Promise.resolve([]),
        touchLastSeen: () => Promise.resolve(),
        people: () => Promise.resolve([]),
      },
      logger: createLogger({
        level: "debug",
        write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
      }),
    });
    const ringing = ringer.ring(CALL);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(ringing).resolves.toBeUndefined();
    expect(logs[0]).toMatchObject({ level: "error", msg: "ringing failed", callId: "call-1" });
  });
});

afterEach(() => {
  vi.useRealTimers();
});
