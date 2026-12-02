import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import type { StoredMessage } from "../../data/message-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";
import { withTimeout } from "../../lib/timeout.js";
import type { ApnsSender } from "../../services/apns.js";
import type { PushResult } from "../../services/push.js";
import type { FcmSender } from "../../services/fcm.js";

/** Sending a notification never holds up the reply for longer than this. */
const PUSH_TIMEOUT_MS = 4000;
/** A notification still worth showing a day later (the phone was off). */
const TTL_MS = 24 * 60 * 60_000;
/** Longest preview shown on the lock screen. */
const PREVIEW_CHARS = 200;

const preview = (text: string): string =>
  text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS - 1)}…` : text;

/**
 * Tells the reader's phones about a new message: iPhones through a normal Apple notification
 * (not the VoIP ringing push), Androids through FCM. The reader sees the sender's name and the
 * message in their own language when it was translated. The app hides it while that chat is open.
 * A sender that isn't configured is skipped. Never rejects; failures are logged.
 */
export function createMessagePush({
  devices,
  names,
  apns,
  fcm,
  logger,
  now = () => new Date(),
}: {
  devices: DeviceStore;
  names: Pick<ProfileStore, "displayName">;
  apns?: ApnsSender;
  fcm?: FcmSender;
  logger: Logger;
  now?: () => Date;
}) {
  async function push(device: DeviceToken, message: StoredMessage, title: string, body: string) {
    const data = {
      event: "message",
      conversationId: message.conversationId,
      messageId: message.id,
    };
    let result: PushResult | undefined;
    if (device.kind === "apns" && apns) {
      result = await apns.send({
        token: device.token,
        environment: device.environment,
        kind: "alert",
        payload: {
          aps: { alert: { title, body }, sound: "default", "thread-id": message.conversationId },
          ...data,
        },
        expiresAt: new Date(now().getTime() + TTL_MS),
      });
    } else if (device.kind === "fcm" && fcm) {
      result = await fcm.send({
        token: device.token,
        data,
        ttlSeconds: TTL_MS / 1000,
        notification: { title, body, tag: message.conversationId },
      });
    }
    if (result?.outcome === "gone") await devices.drop(device.token);
    if (result?.outcome === "failed") {
      logger.warn("message push failed", {
        messageId: message.id,
        platform: device.platform,
        reason: result.reason,
      });
    }
  }

  async function deliver(recipientId: string, message: StoredMessage) {
    const [targets, senderName] = await Promise.all([
      devices.forUser(recipientId),
      names.displayName(message.senderId),
    ]);
    const body = preview(message.translation ?? message.body);
    await Promise.all(targets.map((d) => push(d, message, senderName ?? "Samesay", body)));
  }

  return async ({
    recipientId,
    message,
  }: {
    recipientId: string;
    message: StoredMessage;
  }): Promise<void> => {
    try {
      await withTimeout(deliver(recipientId, message), PUSH_TIMEOUT_MS);
    } catch (err) {
      logger.error("message push failed", {
        messageId: message.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
