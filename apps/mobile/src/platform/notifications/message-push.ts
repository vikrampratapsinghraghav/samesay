import type { PushToken } from "@samesay/core";
import * as Application from "expo-application";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { z } from "zod";

/** Where a tapped notification should take you. */
export type PushTarget = { conversationId: string };

/** Message notifications: this phone's APNs token, and taps on a notification. */
export type NotificationsPort = {
  /** Asks permission the first time; null when refused or unavailable. Never throws. */
  token: () => Promise<PushToken | null>;
  /** Called for the notification that opened the app, and for every later tap. */
  onOpen: (listener: (target: PushTarget) => void) => () => void;
};

// What message-push.ts on the backend puts next to "aps". Anything else is ignored.
const tapSchema = z.object({
  event: z.enum(["message", "missed-call"]),
  conversationId: z.uuid(),
});

/** The chat a notification is about, or null for anything we don't know. */
export function targetOf(data: unknown): PushTarget | null {
  const parsed = tapSchema.safeParse(data);
  return parsed.success ? { conversationId: parsed.data.conversationId } : null;
}

type Engine = Pick<
  typeof Notifications,
  | "requestPermissionsAsync"
  | "getDevicePushTokenAsync"
  | "addNotificationResponseReceivedListener"
  | "getLastNotificationResponse"
>;
type Env = () => Promise<"development" | "production" | null>;

export function createMessagePush(
  engine: Engine = Notifications,
  apnsEnvironment: Env = Application.getIosPushNotificationServiceEnvironmentAsync,
  platform: string = Platform.OS,
): NotificationsPort {
  return {
    token: async () => {
      // Android stays compatible but has no FCM wiring yet (iPhone only for now).
      if (platform !== "ios") return null;
      try {
        const permission = await engine.requestPermissionsAsync();
        if (!permission.granted) return null;
        const device = await engine.getDevicePushTokenAsync();
        if (typeof device.data !== "string") return null;
        const environment = (await apnsEnvironment()) === "development" ? "sandbox" : "production";
        return { token: device.data, platform: "ios", environment, purpose: "messages" };
      } catch {
        return null;
      }
    },
    onOpen: (listener) => {
      const open = (data: unknown) => {
        const target = targetOf(data);
        if (target) listener(target);
      };
      const first = engine.getLastNotificationResponse();
      if (first) open(first.notification.request.content.data);
      const subscription = engine.addNotificationResponseReceivedListener((response) => {
        open(response.notification.request.content.data);
      });
      return () => {
        subscription.remove();
      };
    },
  };
}

/** While the app is open, show message banners too (the chat list updates live anyway). */
export function showWhileOpen(engine: Pick<typeof Notifications, "setNotificationHandler">) {
  engine.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
}
