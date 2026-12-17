import type { PushToken } from "@samesay/core";
import * as Application from "expo-application";
import RNCallKeep from "react-native-callkeep";
import RNVoipPushNotification from "react-native-voip-push-notification";

/** What the phone's own call screen (CallKit) tells the app. Call ids are lowercase UUIDs. */
export type CallKitEvent =
  | { type: "answer"; callId: string }
  /** Declined, or hung up from the call screen or a headset. */
  | { type: "end"; callId: string }
  | { type: "mute"; callId: string; muted: boolean }
  /** iOS handed the app the audio session (it starts the microphone and speaker). */
  | { type: "audio"; active: boolean };

/** Why a call stopped on the other side, for the phone's call screen and Recents. */
export type EndReason = "remote" | "unanswered" | "answered-elsewhere" | "failed";

export type CallInfo = { id: string; name: string; video: boolean };

/** The phone's call screen (CallKit) and the VoIP token that wakes it for incoming calls. */
export type CallKitPort = {
  /** Shows the incoming call screen; nothing changes if the VoIP push already showed it. */
  showIncoming: (call: CallInfo) => void;
  startOutgoing: (call: CallInfo) => void;
  /** Your outgoing call was answered. */
  connected: (callId: string) => void;
  /** You ended it in the app. */
  end: (callId: string) => void;
  /** It ended elsewhere: the other person, a timeout or your other phone. */
  ended: (callId: string, reason: EndReason) => void;
  setMuted: (callId: string, muted: boolean) => void;
  /** Events, including any from before the app's JavaScript started (answer on a locked phone). */
  onEvent: (listener: (event: CallKitEvent) => void) => () => void;
  /** This phone's PushKit token for incoming calls; null when there is none. Never throws. */
  voipToken: () => Promise<PushToken | null>;
};

const REASONS: Record<EndReason, number> = {
  failed: 1,
  remote: 2,
  unanswered: 3,
  "answered-elsewhere": 4,
};

type Keep = Pick<
  typeof RNCallKeep,
  | "displayIncomingCall"
  | "startCall"
  | "reportConnectedOutgoingCallWithUUID"
  | "endCall"
  | "reportEndCallWithUUID"
  | "setMutedCall"
  | "addEventListener"
  | "getInitialEvents"
  | "clearInitialEvents"
>;
type Voip = Pick<typeof RNVoipPushNotification, "addEventListener">;
type Env = () => Promise<"development" | "production" | null>;

const TOKEN_WAIT_MS = 10_000;

/** A CallKit event from what RNCallKeep reports (live or saved from before JavaScript ran). */
export function eventOf(name: string, data: unknown): CallKitEvent | null {
  const body = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
  const callId = typeof body["callUUID"] === "string" ? body["callUUID"].toLowerCase() : null;
  if (name.endsWith("AudioSession")) {
    return { type: "audio", active: !name.endsWith("DidDeactivateAudioSession") };
  }
  if (!callId) return null;
  if (name.endsWith("PerformAnswerCallAction")) return { type: "answer", callId };
  if (name.endsWith("PerformEndCallAction")) return { type: "end", callId };
  if (name.endsWith("DidPerformSetMutedCallAction") && typeof body["muted"] === "boolean") {
    return { type: "mute", callId, muted: body["muted"] };
  }
  return null;
}

function createEvents(keep: Keep) {
  const listeners = new Set<(event: CallKitEvent) => void>();
  // Held until someone listens: an answer from the lock screen can come before the app is ready.
  let held: CallKitEvent[] = [];
  const emit = (event: CallKitEvent | null) => {
    if (!event) return;
    if (listeners.size === 0) held.push(event);
    for (const listener of listeners) listener(event);
  };
  keep.addEventListener("answerCall", (d) => {
    emit(eventOf("PerformAnswerCallAction", d));
  });
  keep.addEventListener("endCall", (d) => {
    emit(eventOf("PerformEndCallAction", d));
  });
  keep.addEventListener("didPerformSetMutedCallAction", (d) => {
    emit(eventOf("DidPerformSetMutedCallAction", d));
  });
  keep.addEventListener("didActivateAudioSession", () => {
    emit({ type: "audio", active: true });
  });
  keep.addEventListener("didDeactivateAudioSession", () => {
    emit({ type: "audio", active: false });
  });
  void keep
    .getInitialEvents()
    .then((saved) => {
      for (const { name, data } of saved) emit(eventOf(name, data));
      keep.clearInitialEvents();
    })
    .catch(() => undefined);
  return (listener: (event: CallKitEvent) => void) => {
    listeners.add(listener);
    const replay = held;
    held = [];
    for (const event of replay) listener(event);
    return () => {
      listeners.delete(listener);
    };
  };
}

function createVoipToken(voip: Voip, apnsEnvironment: Env, waitMs: number) {
  let token: string | null = null;
  const waiting = new Set<() => void>();
  const got = (value: unknown) => {
    if (typeof value !== "string" || value.length === 0) return;
    token = value;
    for (const wake of waiting) wake();
  };
  voip.addEventListener("register", got);
  voip.addEventListener("didLoadWithEvents", (saved) => {
    for (const { name, data } of saved) {
      if (name === "RNVoipPushRemoteNotificationsRegisteredEvent") got(data);
    }
  });
  const known = () =>
    token !== null
      ? Promise.resolve(token)
      : new Promise<string | null>((resolve) => {
          const wake = () => {
            waiting.delete(wake);
            clearTimeout(timer);
            resolve(token);
          };
          const timer = setTimeout(wake, waitMs);
          waiting.add(wake);
        });
  return async (): Promise<PushToken | null> => {
    try {
      const value = await known();
      if (!value) return null;
      const environment = (await apnsEnvironment()) === "development" ? "sandbox" : "production";
      return { token: value, platform: "ios", environment, purpose: "calls" };
    } catch {
      return null;
    }
  };
}

/**
 * CallKit through react-native-callkeep. Native code (plugins/ios/SamesayPushKit.m) owns PushKit
 * and shows incoming calls; JavaScript never registers for VoIP itself (docs/adr/0004).
 */
export function createCallKit(
  keep: Keep = RNCallKeep,
  voip: Voip = RNVoipPushNotification,
  apnsEnvironment: Env = Application.getIosPushNotificationServiceEnvironmentAsync,
  waitMs = TOKEN_WAIT_MS,
): CallKitPort {
  return {
    showIncoming: ({ id, name, video }) => {
      keep.displayIncomingCall(id, name, name, "generic", video);
    },
    startOutgoing: ({ id, name, video }) => {
      keep.startCall(id, name, name, "generic", video);
    },
    connected: (callId) => {
      keep.reportConnectedOutgoingCallWithUUID(callId);
    },
    end: (callId) => {
      keep.endCall(callId);
    },
    ended: (callId, reason) => {
      keep.reportEndCallWithUUID(callId, REASONS[reason]);
    },
    setMuted: (callId, muted) => {
      keep.setMutedCall(callId, muted);
    },
    onEvent: createEvents(keep),
    voipToken: createVoipToken(voip, apnsEnvironment, waitMs),
  };
}
