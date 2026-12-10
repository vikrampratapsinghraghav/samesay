import { randomUUID } from "expo-crypto";
import * as Notifications from "expo-notifications";
import { createCallKit } from "./calls/callkit.ts";
import { createLiveKitMedia } from "./calls/livekit-media.tsx";
import { createHaptics } from "./haptics/haptics.ts";
import { createNetwork } from "./network/network.ts";
import { createMessagePush, showWhileOpen } from "./notifications/message-push.ts";
import type { Ports } from "./ports.tsx";
import { useNativeVoiceRecorder } from "./recorder/voice-recorder.ts";
import { createShare } from "./share/share.ts";

/** The real native capabilities, for the running app (tests use createFakePorts). */
export function createNativePorts(): Ports {
  showWhileOpen(Notifications);
  return {
    calls: { media: createLiveKitMedia(), callKit: createCallKit() },
    haptics: createHaptics(),
    network: createNetwork(),
    notifications: createMessagePush(),
    newId: randomUUID,
    share: createShare(),
    useVoiceRecorder: useNativeVoiceRecorder,
  };
}
