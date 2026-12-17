import type { DeviceStore, DeviceToken } from "../../data/device-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";
import { withTimeout } from "../../lib/timeout.js";
import type { ApnsSender } from "../../services/apns.js";
import type { PushResult } from "../../services/push.js";
import type { FcmSender } from "../../services/fcm.js";
import type { Ringer, RingTarget } from "../../domain/ringer.js";

/** A "stop" is still worth delivering a little after the ring time is up. */
const STOP_TTL_MS = 2 * 60_000;
/** Ringing never holds up starting or answering a call for longer than this. */
const PUSH_TIMEOUT_MS = 4000;

/**
 * Rings and stops ringing the callee's phones: iPhones through Apple VoIP push, Androids through
 * FCM. A sender that isn't configured is skipped. Never rejects; every failure is logged.
 */
export function createPushRinger({
  devices,
  names,
  apns,
  fcm,
  logger,
  now = () => new Date(),
}: {
  devices: DeviceStore;
  names: ProfileStore;
  apns?: ApnsSender;
  fcm?: FcmSender;
  logger: Logger;
  now?: () => Date;
}): Ringer {
  async function push(device: DeviceToken, data: Record<string, string>, expiresAt: Date) {
    let result: PushResult;
    if (device.kind === "voip" && apns) {
      result = await apns.send({
        token: device.token,
        environment: device.environment,
        payload: data,
        expiresAt,
      });
    } else if (device.kind === "fcm" && fcm) {
      const ttlSeconds = Math.max(1, Math.round((expiresAt.getTime() - now().getTime()) / 1000));
      result = await fcm.send({ token: device.token, data, ttlSeconds });
    } else {
      logger.warn("push not configured", { callId: data["callId"], platform: device.platform });
      return;
    }
    if (result.outcome === "gone") {
      logger.info("push token dropped", {
        callId: data["callId"],
        platform: device.platform,
        kind: device.kind,
      });
      await devices.drop(device.token);
    }
    if (result.outcome === "failed") {
      logger.warn("push failed", {
        callId: data["callId"],
        event: data["event"],
        platform: device.platform,
        reason: result.reason,
      });
    }
  }

  async function send(
    call: RingTarget,
    event: "ring" | "stop",
    expiresAt: Date,
    exceptDevice?: string,
  ) {
    try {
      await withTimeout(deliver(call, event, expiresAt, exceptDevice), PUSH_TIMEOUT_MS);
    } catch (err) {
      logger.error("ringing failed", {
        callId: call.callId,
        event,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async function deliver(
    call: RingTarget,
    event: "ring" | "stop",
    expiresAt: Date,
    exceptDevice?: string,
  ) {
    const [targets, callerName] = await Promise.all([
      devices.forUser(call.calleeId),
      names.displayName(call.callerId),
    ]);
    const data = {
      event,
      callId: call.callId,
      code: call.code,
      type: call.type,
      callerName: callerName ?? "Samesay",
    };
    const phones = targets.filter((d) => d.deviceId !== exceptDevice && d.kind !== "apns");
    logger.info("ringing", { callId: call.callId, event, phones: phones.length });
    await Promise.all(phones.map((d) => push(d, data, expiresAt)));
  }

  return {
    ring: (call) => send(call, "ring", call.ringExpiresAt),
    stop: (call, options) =>
      send(call, "stop", new Date(now().getTime() + STOP_TTL_MS), options?.exceptDevice),
  };
}
