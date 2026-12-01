import type { DeviceStore } from "../../data/device-store.js";

/**
 * Phones that ring for a person. iPhones ring through Apple VoIP push (their build decides
 * sandbox or production); Android phones through FCM, which has only one environment.
 */
export function createDevices({ store }: { store: DeviceStore }) {
  return {
    register: (input: {
      userId: string;
      token: string;
      deviceId: string;
      platform: "ios" | "android";
      environment: "sandbox" | "production";
    }) =>
      store.register({
        ...input,
        kind: input.platform === "ios" ? "voip" : "fcm",
        environment: input.platform === "ios" ? input.environment : "production",
      }),
    remove: ({ userId, token }: { userId: string; token: string }) => store.remove(userId, token),
  };
}

export type Devices = ReturnType<typeof createDevices>;
