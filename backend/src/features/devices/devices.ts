import type { DeviceStore } from "../../data/device-store.js";

/**
 * Phones that ring and notify a person. An iPhone registers two tokens: its VoIP token rings for
 * calls, its notification token shows messages (its build decides sandbox or production). An
 * Android phone's one FCM token does both, and FCM has only one environment.
 */
export function createDevices({ store }: { store: DeviceStore }) {
  return {
    register: (input: {
      userId: string;
      token: string;
      deviceId: string;
      platform: "ios" | "android";
      environment: "sandbox" | "production";
      /** What the token is for; default "calls". */
      purpose?: "calls" | "messages";
    }) => {
      const { purpose = "calls", ...device } = input;
      const ios = device.platform === "ios";
      return store.register({
        ...device,
        kind: ios ? (purpose === "calls" ? "voip" : "apns") : "fcm",
        environment: ios ? device.environment : "production",
      });
    },
    remove: ({ userId, token }: { userId: string; token: string }) => store.remove(userId, token),
  };
}

export type Devices = ReturnType<typeof createDevices>;
