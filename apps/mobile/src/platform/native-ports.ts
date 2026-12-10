import { randomUUID } from "expo-crypto";
import * as Notifications from "expo-notifications";
import { createCallKit } from "./calls/callkit.ts";
import { createFakeMedia } from "./calls/fake-calls.tsx";
import { createLiveKitMedia } from "./calls/livekit-media.tsx";
import { createHaptics } from "./haptics/haptics.ts";
import { createNetwork } from "./network/network.ts";
import { createMessagePush, showWhileOpen } from "./notifications/message-push.ts";
import type { Ports } from "./ports.tsx";
import { useNativeVoiceRecorder } from "./recorder/voice-recorder.ts";
import { createShare } from "./share/share.ts";

/**
 * The real native capabilities, for the running app (tests use createFakePorts). With the mock
 * backend (`mock`), calls use in-memory media: there is no LiveKit server to join.
 */
export function createNativePorts({ mock = false }: { mock?: boolean } = {}): Ports {
  showWhileOpen(Notifications);
  const media = mock ? createFakeMedia().media : createLiveKitMedia();
  return {
    calls: { media, callKit: createCallKit() },
    haptics: createHaptics(),
    network: createNetwork(),
    notifications: createMessagePush(),
    newId: randomUUID,
    share: createShare(),
    useVoiceRecorder: useNativeVoiceRecorder,
  };
}
