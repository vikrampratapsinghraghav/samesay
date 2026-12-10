import { createHaptics } from "./haptics/haptics.ts";
import { createNetwork } from "./network/network.ts";
import type { Ports } from "./ports.tsx";
import { useNativeVoiceRecorder } from "./recorder/voice-recorder.ts";

/** The real native capabilities, for the running app (tests use createFakePorts). */
export const createNativePorts = (): Ports => ({
  haptics: createHaptics(),
  network: createNetwork(),
  useVoiceRecorder: useNativeVoiceRecorder,
});
