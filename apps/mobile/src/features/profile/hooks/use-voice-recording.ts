import { useVoiceChange } from "@samesay/core";
import { useEffect, useRef, useState } from "react";
import { isMicDenied, usePorts, type RecordedAudio } from "../../../platform/index.ts";
import { MAX_SECONDS, MIN_SECONDS } from "../model/voice.ts";

export type RecordingStep = "idle" | "recording" | "denied" | "failed";

/** Seconds since `from` (ms), ticking once a second; 0 when not running. */
function useSeconds(from: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (from === null) return;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [from]);
  return from === null ? 0 : Math.max(0, Math.floor((now - from) / 1000));
}

/** The microphone session: start, stop (then `save` the file), and its step. */
function useRecorderSession(save: (audio: RecordedAudio) => Promise<unknown>) {
  const recorder = usePorts().useVoiceRecorder();
  const [step, setStep] = useState<RecordingStep>("idle");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const recording = useRef(false);

  // Leaving the screen mid-recording frees the microphone.
  useEffect(
    () => () => {
      if (recording.current) recorder.cancel();
    },
    [recorder],
  );

  const start = () => {
    recorder.start().then(
      () => {
        recording.current = true;
        setStartedAt(Date.now());
        setStep("recording");
      },
      (error: unknown) => {
        setStep(isMicDenied(error) ? "denied" : "failed");
      },
    );
  };
  const stop = () => {
    if (!recording.current) return;
    recording.current = false;
    setStartedAt(null);
    recorder
      .stop()
      .then(save)
      .then(
        () => {
          setStep("idle");
        },
        () => {
          setStep("failed");
        },
      );
  };
  return { step, setStep, startedAt, start, stop };
}

/** Records a voice sample (30 s to 3 min) and uploads it with consent. */
export function useVoiceRecording() {
  const { upload, remove } = useVoiceChange();
  const session = useRecorderSession((audio) => upload.mutateAsync(audio));
  const seconds = useSeconds(session.startedAt);

  // Long enough: stop by itself at 3 minutes.
  useEffect(() => {
    if (session.step === "recording" && seconds >= MAX_SECONDS) session.stop();
  });

  return {
    step: session.step,
    seconds,
    enough: seconds >= MIN_SECONDS,
    start: () => {
      upload.reset();
      session.start();
    },
    stop: session.stop,
    upload,
    remove,
    resetStep: () => {
      session.setStep("idle");
    },
  };
}
