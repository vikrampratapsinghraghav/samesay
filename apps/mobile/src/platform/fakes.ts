import { createFakeCallKit, createFakeMedia } from "./calls/fake-calls.tsx";
import type { Ports } from "./ports.tsx";
import { MicDeniedError, type VoiceRecorder } from "./recorder/voice-recorder.ts";

/** A recorder that "records" at once; `denied` acts as if the microphone permission was refused. */
export function createFakeRecorder({ denied = false } = {}): VoiceRecorder {
  return {
    start: () => (denied ? Promise.reject(new MicDeniedError()) : Promise.resolve()),
    stop: () => Promise.resolve({ uri: "file:///voice.m4a", name: "voice.m4a", type: "audio/mp4" }),
    cancel: () => undefined,
  };
}

/** Native capabilities that do nothing (or what a test tells them): for tests and mock mode. */
export function createFakePorts(overrides: Partial<Ports> = {}): Ports {
  const fakeRecorder = createFakeRecorder();
  let ids = 0;
  return {
    calls: { media: createFakeMedia().media, callKit: createFakeCallKit().callKit },
    haptics: {
      tap: () => undefined,
      success: () => undefined,
      warning: () => undefined,
    },
    network: {
      onChange: (listener) => {
        listener(true);
        return () => undefined;
      },
    },
    notifications: {
      token: () => Promise.resolve(null),
      onOpen: () => () => undefined,
    },
    newId: () => {
      ids += 1;
      return `00000000-0000-4000-8000-${String(ids).padStart(12, "0")}`;
    },
    share: { share: () => Promise.resolve() },
    useVoiceRecorder: () => fakeRecorder,
    ...overrides,
  };
}
