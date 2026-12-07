import { useEffect, useRef, useState } from "react";
import { useVoice, useVoiceChange } from "../api/hooks/voice.ts";
import { useServices } from "../api/provider.tsx";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Icon } from "../design/icon.tsx";
import { duration } from "../lib/format-time.ts";
import { isMicDenied, type RecordingSession } from "../lib/recorder.ts";
import styles from "./setup-screen.module.css";

/** POST /api/me/voice takes 30 s to 3 min of audio. */
const MIN_SECONDS = 30;
const MAX_SECONDS = 180;

type Step = "idle" | "recording" | "denied" | "failed";

const MIC_DENIED = "Samesay can't use your microphone. Allow it in Settings, then try again.";

/** Seconds since `from` (ms), ticking once a second; null when not running. */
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

/**
 * Records your voice (30 s–3 min), uploads it with consent, then shows it being made.
 * Your voice, when you have one, can be recorded again or deleted.
 */
export function VoiceRecorder() {
  const { recorder } = useServices();
  const voice = useVoice();
  const { upload, remove } = useVoiceChange();
  const [step, setStep] = useState<Step>("idle");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const session = useRef<RecordingSession | null>(null);
  const seconds = useSeconds(startedAt);

  // Leaving the screen mid-recording frees the microphone.
  useEffect(
    () => () => {
      session.current?.cancel();
    },
    [],
  );

  const start = () => {
    upload.reset();
    recorder.start().then(
      (s) => {
        session.current = s;
        setStartedAt(Date.now());
        setStep("recording");
      },
      (error: unknown) => {
        setStep(isMicDenied(error) ? "denied" : "failed");
      },
    );
  };

  const stop = () => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    void current.stop().then((audio) => {
      setStartedAt(null);
      upload.mutate(audio, {
        onSuccess: () => {
          setStep("idle");
        },
        onError: () => {
          setStep("failed");
        },
      });
    });
  };

  // Long enough: stop by itself at 3 minutes.
  useEffect(() => {
    if (step === "recording" && seconds >= MAX_SECONDS) stop();
  });

  if (step === "recording" || upload.isPending) {
    const enough = seconds >= MIN_SECONDS;
    return (
      <>
        <p className={styles.rec} role="status">
          <span className={styles.dot} aria-hidden="true" />
          <span className="visually-hidden">Recording,</span>
          <span className={styles.time}>{duration(seconds)}</span>
          <span className={styles.wave} aria-hidden="true" />
        </p>
        {!enough && <p className={styles.text}>Keep reading: at least 30 seconds.</p>}
        <Button
          block
          icon="pause"
          disabled={!enough}
          loading={upload.isPending && "Saving"}
          onClick={stop}
        >
          Stop recording
        </Button>
      </>
    );
  }

  const mine = voice.data ?? null;
  const problem =
    step === "denied"
      ? MIC_DENIED
      : step === "failed"
        ? (upload.error?.message ?? "Couldn't record. Try again.")
        : remove.isError
          ? remove.error.message
          : null;
  return (
    <>
      {problem && <Alert kind="error">{problem}</Alert>}
      {mine?.status === "processing" && (
        <p className={styles.saved} role="status">
          <Icon name="check" size={20} />
          Saved. We're making your voice; it takes a few minutes.
        </p>
      )}
      {mine?.status === "ready" && (
        <p className={styles.saved} role="status">
          <Icon name="check" size={20} />
          Your family hears you in your own voice.
        </p>
      )}
      {mine?.status === "failed" && (
        <Alert kind="error">Your voice didn't work out. Record it again.</Alert>
      )}
      {!mine && (
        <p className={styles.text}>
          By recording, you agree Samesay makes a copy of your voice to speak your translated words
          in calls. You can delete it any time.
        </p>
      )}
      <Button
        block
        variant={mine?.status === "ready" ? "secondary" : "primary"}
        icon="mic"
        onClick={start}
      >
        {mine || step === "failed" ? "Record again" : "Start recording"}
      </Button>
      {mine && (
        <Button
          block
          variant="quiet"
          loading={remove.isPending && "Deleting"}
          onClick={() => {
            setStep("idle");
            remove.mutate();
          }}
        >
          Delete my voice
        </Button>
      )}
    </>
  );
}
