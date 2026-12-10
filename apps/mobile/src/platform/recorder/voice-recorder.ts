import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { useMemo } from "react";

/** What an upload needs: the recorded file on disk (multipart field `audio`). */
export type RecordedAudio = { uri: string; name: string; type: string };

/** Records one voice sample at a time. `start` rejects with MicDeniedError without permission. */
export type VoiceRecorder = {
  start: () => Promise<void>;
  stop: () => Promise<RecordedAudio>;
  cancel: () => void;
};

export class MicDeniedError extends Error {
  constructor() {
    super("Microphone permission denied");
    this.name = "MicDeniedError";
  }
}

export const isMicDenied = (error: unknown): boolean => error instanceof MicDeniedError;

type Engine = Pick<
  ReturnType<typeof useAudioRecorder>,
  "prepareToRecordAsync" | "record" | "stop" | "uri"
>;

/** The recorder over an expo-audio engine (split out so it can be tested without native code). */
export function createVoiceRecorder(
  engine: Engine,
  permissions = requestRecordingPermissionsAsync,
  audioMode = setAudioModeAsync,
): VoiceRecorder {
  return {
    start: async () => {
      const permission = await permissions();
      if (!permission.granted) throw new MicDeniedError();
      await audioMode({ allowsRecording: true, playsInSilentMode: true });
      await engine.prepareToRecordAsync();
      engine.record();
    },
    stop: async () => {
      await engine.stop();
      await audioMode({ allowsRecording: false });
      if (!engine.uri) throw new Error("Recording has no file");
      // m4a (AAC), which POST /api/me/voice accepts as audio/mp4.
      return { uri: engine.uri, name: "voice.m4a", type: "audio/mp4" };
    },
    cancel: () => {
      void engine.stop().catch(() => undefined);
    },
  };
}

/** The phone's microphone, as a hook (expo-audio ties the recorder to the component's life). */
export function useNativeVoiceRecorder(): VoiceRecorder {
  const engine = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  return useMemo(() => createVoiceRecorder(engine), [engine]);
}
