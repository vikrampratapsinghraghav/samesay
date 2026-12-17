/** Native adapters behind interfaces. Features use `usePorts()`; tests use `createFakePorts()`. */
export { createFakePorts, createFakeRecorder } from "./fakes.ts";
export { createNativePorts } from "./native-ports.ts";
export { PortsProvider, usePorts, type Ports } from "./ports.tsx";
export type { HapticsPort } from "./haptics/haptics.ts";
export type { NetworkPort } from "./network/network.ts";
export type { NotificationsPort, PushTarget } from "./notifications/message-push.ts";
export { pushTokensFrom } from "./notifications/push-tokens.ts";
export { useOnline } from "./network/use-online.ts";
export type { SharePort } from "./share/share.ts";
export { isMicDenied, type RecordedAudio, type VoiceRecorder } from "./recorder/voice-recorder.ts";
export type {
  CallMedia,
  CallRoom,
  CallVideoProps,
  RoomEvent,
  RoomState,
  VideoSource,
} from "./calls/call-media.ts";
export { mediaProblem } from "./calls/call-media.ts";
export type { CallInfo, CallKitEvent, CallKitPort, EndReason } from "./calls/callkit.ts";
export { createFakeCallKit, createFakeMedia, type FakeRoom } from "./calls/fake-calls.tsx";
