import type { StoredCall } from "../../data/call-store.js";
import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import type { StoredMessage } from "../../data/message-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";
import { withTimeout } from "../../lib/timeout.js";
import type { ApnsSender } from "../../services/apns.js";
import type { PushResult } from "../../services/push.js";
import type { FcmSender } from "../../services/fcm.js";

/** Sending a notification never holds up the caller for longer than this. */
const PUSH_TIMEOUT_MS = 4000;
/** A notification still worth showing a day later (the phone was off). */
const TTL_MS = 24 * 60 * 60_000;
/** Longest preview shown on the lock screen. */
const PREVIEW_CHARS = 200;
/** "Missed call" in each app language; anything else gets English. */
const MISSED_CALL: Record<string, string> = {
  en: "Missed call",
  uz: "Javobsiz qo'ng'iroq",
  ru: "Пропущенный звонок",
};

const preview = (text: string): string =>
  text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS - 1)}…` : text;

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

interface SenderDeps {
  devices: DeviceStore;
  apns?: ApnsSender | undefined;
  fcm?: FcmSender | undefined;
  logger: Logger;
  now: () => Date;
}

interface Alert {
  title: string;
  body: string;
  /** Groups notifications per chat on the lock screen. */
  conversationId: string;
  data: Record<string, string>;
  /** Ids logged when a push fails (never text). */
  ids: Record<string, string>;
}

/**
 * Sends a normal notification (not the VoIP ringing push) to every phone of one person: iPhones
 * through Apple, Androids through FCM. A sender that isn't configured is skipped; a token the
 * platform no longer knows is forgotten.
 */
function createAlertSender({ devices, apns, fcm, logger, now }: SenderDeps) {
  async function push(device: DeviceToken, alert: Alert) {
    const { title, body, conversationId, data } = alert;
    let result: PushResult | undefined;
    if (device.kind === "apns" && apns) {
      result = await apns.send({
        token: device.token,
        environment: device.environment,
        kind: "alert",
        payload: {
          aps: { alert: { title, body }, sound: "default", "thread-id": conversationId },
          ...data,
        },
        expiresAt: new Date(now().getTime() + TTL_MS),
      });
    } else if (device.kind === "fcm" && fcm) {
      result = await fcm.send({
        token: device.token,
        data,
        ttlSeconds: TTL_MS / 1000,
        notification: { title, body, tag: conversationId },
      });
    }
    if (result?.outcome === "gone") {
      logger.info("push token dropped", {
        ...alert.ids,
        platform: device.platform,
        kind: device.kind,
      });
      await devices.drop(device.token);
    }
    if (result?.outcome === "failed") {
      logger.warn(`${data["event"] ?? "alert"} push failed`, {
        ...alert.ids,
        platform: device.platform,
        reason: result.reason,
      });
    }
  }

  return async (userId: string, alert: Alert) => {
    const targets = await devices.forUser(userId);
    await Promise.all(targets.map((d) => push(d, alert)));
  };
}

/**
 * Tells the reader's phones about a new message. The reader sees the sender's name and the
 * message in their own language when it was translated. The app hides it while that chat is open.
 * Never rejects; failures are logged.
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
  const send = createAlertSender({ devices, apns, fcm, logger, now });

  async function deliver(recipientId: string, message: StoredMessage) {
    const senderName = await names.displayName(message.senderId);
    await send(recipientId, {
      title: senderName ?? "Samesay",
      body: preview(message.translation ?? message.body),
      conversationId: message.conversationId,
      data: { event: "message", conversationId: message.conversationId, messageId: message.id },
      ids: { messageId: message.id },
    });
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
      logger.error("message push failed", { messageId: message.id, error: errorText(err) });
    }
  };
}

/**
 * Tells the callee's phones about a call that rang out unanswered: the caller's name, and
 * "Missed call" in the callee's language. Any other finished call is ignored. Never rejects.
 */
export function createMissedCallPush({
  devices,
  profiles,
  apns,
  fcm,
  logger,
  now = () => new Date(),
}: {
  devices: DeviceStore;
  profiles: Pick<ProfileStore, "displayName" | "languages">;
  apns?: ApnsSender;
  fcm?: FcmSender;
  logger: Logger;
  now?: () => Date;
}) {
  const send = createAlertSender({ devices, apns, fcm, logger, now });

  async function deliver(call: StoredCall) {
    const [callerName, people] = await Promise.all([
      profiles.displayName(call.callerId),
      profiles.languages([call.calleeId]),
    ]);
    const lang = people.find((p) => p.userId === call.calleeId)?.lang ?? "en";
    await send(call.calleeId, {
      title: callerName ?? "Samesay",
      body: MISSED_CALL[lang] ?? "Missed call",
      conversationId: call.conversationId,
      data: { event: "missed-call", callId: call.id, conversationId: call.conversationId },
      ids: { callId: call.id },
    });
  }

  return async (call: StoredCall): Promise<void> => {
    if (call.state !== "missed" || call.answeredAt !== null) return;
    try {
      await withTimeout(deliver(call), PUSH_TIMEOUT_MS);
    } catch (err) {
      logger.error("missed-call push failed", { callId: call.id, error: errorText(err) });
    }
  };
}
