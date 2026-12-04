import { describe, expect, it } from "vitest";
import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { ConflictError } from "../../errors/app-error.js";
import { createDevices } from "./devices.js";

function setup() {
  const saved: DeviceToken[] = [];
  const removed: [string, string][] = [];
  const store: DeviceStore = {
    register: (d) => {
      saved.push(d);
      return Promise.resolve();
    },
    remove: (userId, token) => {
      removed.push([userId, token]);
      return Promise.resolve();
    },
    forUser: () => Promise.resolve([]),
    drop: () => Promise.resolve(),
  };
  return { devices: createDevices({ store }), saved, removed };
}

describe("devices", () => {
  it("an iPhone registers its VoIP push token", async () => {
    const { devices, saved } = setup();
    await devices.register({
      userId: "u1",
      token: "t".repeat(64),
      deviceId: "iphone-15",
      platform: "ios",
      environment: "sandbox",
    });
    expect(saved).toEqual([
      {
        userId: "u1",
        token: "t".repeat(64),
        deviceId: "iphone-15",
        platform: "ios",
        kind: "voip",
        environment: "sandbox",
      },
    ]);
  });

  it("an iPhone also registers its notification token, for messages", async () => {
    const { devices, saved } = setup();
    await devices.register({
      userId: "u1",
      token: "n".repeat(64),
      deviceId: "iphone-15",
      platform: "ios",
      environment: "production",
      purpose: "messages",
    });
    expect(saved[0]).toMatchObject({ deviceId: "iphone-15", kind: "apns" });
  });

  it("an Android phone's one FCM token serves calls and messages alike", async () => {
    const { devices, saved } = setup();
    await devices.register({
      userId: "u1",
      token: "f".repeat(40),
      deviceId: "pixel",
      platform: "android",
      environment: "production",
      purpose: "messages",
    });
    expect(saved[0]).toMatchObject({ kind: "fcm" });
  });

  it("an Android phone registers its FCM token (always production)", async () => {
    const { devices, saved } = setup();
    await devices.register({
      userId: "u1",
      token: "f".repeat(40),
      deviceId: "pixel",
      platform: "android",
      environment: "sandbox",
    });
    expect(saved[0]).toMatchObject({ kind: "fcm", environment: "production" });
  });

  it("signing out forgets only that person's token", async () => {
    const { devices, removed } = setup();
    await devices.remove({ userId: "u1", token: "abc" });
    expect(removed).toEqual([["u1", "abc"]]);
  });
  it("a token registered to another phone's account is 409", async () => {
    const devices = createDevices({
      store: {
        register: () => Promise.reject(new StoreRefusal("TOKEN_TAKEN")),
        remove: () => Promise.resolve(),
        forUser: () => Promise.resolve([]),
        drop: () => Promise.resolve(),
      },
    });
    await expect(
      devices.register({
        userId: "u1",
        token: "t".repeat(64),
        deviceId: "iphone-15",
        platform: "ios",
        environment: "production",
      }),
    ).rejects.toEqual(new ConflictError("This phone is registered to another account"));
  });

  it("a deleted account (its token still valid for up to an hour) is 401: sign in again", async () => {
    const devices = createDevices({
      store: {
        register: () => Promise.reject(new StoreRefusal("NO_PROFILE")),
        remove: () => Promise.resolve(),
        forUser: () => Promise.resolve([]),
        drop: () => Promise.resolve(),
      },
    });
    await expect(
      devices.register({
        userId: "u1",
        token: "t".repeat(64),
        deviceId: "iphone-15",
        platform: "ios",
        environment: "production",
      }),
    ).rejects.toMatchObject({ status: 401 });
  });
});
