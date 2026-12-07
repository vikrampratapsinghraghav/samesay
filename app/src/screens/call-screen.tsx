import { useEffect, useState } from "react";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { CallButton, CallControls } from "../components/ui/call-controls.tsx";
import { Caption } from "../components/ui/caption.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { Icon } from "../design/icon.tsx";
import { cx } from "../lib/cx.ts";
import type { PublicCall } from "@samesay/contracts";
import { useCall, useCallAction } from "../api/hooks/calls.ts";
import { useConversations } from "../api/hooks/chats.ts";
import { useServices } from "../api/provider.tsx";
import { duration } from "../lib/format-time.ts";
import { useNav } from "../lib/nav.tsx";
import styles from "./call-screen.module.css";

export const CALL_STATES = [
  "video",
  "video-camera-off",
  "video-reconnecting",
  "video-translation-off",
  "voice",
  "voice-reconnecting",
  "voice-ended",
] as const;
export type CallState = (typeof CALL_STATES)[number];

const ME = "Vikram";
const THEM = "Mexriniso";
const VIDEO_TIMER = "12:04";
const VOICE_TIMER = "04:31";
const VIDEO_CAPTION = {
  speaker: THEM,
  text: "How are the children? Is everyone well?",
  original: "Bolalar qalay? Hammasi yaxshimi?",
};
const VOICE_CAPTION = {
  speaker: "You",
  text: "We'll come in March, inshallah.",
  original: "Martda kelamiz, inshaalloh.",
};

function Reconnecting() {
  return <OfflineBar message="Reconnecting…" />;
}

function Pip({ cameraOff }: { cameraOff: boolean }) {
  if (!cameraOff) return <div className={styles.pip} role="img" aria-label="Your video" />;
  return (
    <div className={cx(styles.pip, styles.pipOff)} role="img" aria-label="Your camera is off">
      <span className={styles.initial} aria-hidden="true">
        {ME.charAt(0)}
      </span>
      <Icon name="video-off" size={20} />
    </div>
  );
}

/** What a call screen shows: the gallery's fixed call, or a real one. */
type CallView = {
  name: string;
  status: string;
  /** Captions need the LiveKit connection; real calls don't have it yet. */
  captions: boolean;
  /** Without it, End goes back (gallery). */
  onEnd?: () => void;
};

const MOCK_VIDEO: CallView = { name: THEM, status: VIDEO_TIMER, captions: true };
const MOCK_VOICE: CallView = { name: THEM, status: VOICE_TIMER, captions: true };

function VideoCall({ state, view = MOCK_VIDEO }: { state: CallState; view?: CallView }) {
  const { back } = useNav();
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(state === "video-camera-off");
  const [captions, setCaptions] = useState(true);
  const translationOff = state === "video-translation-off";
  return (
    <main className={cx(styles.screen, styles.video)}>
      <div className={styles.remote} role="img" aria-label={`${view.name}'s video`} />
      {state === "video-reconnecting" && <Reconnecting />}
      <div className={styles.body}>
        <div className={styles.videoTop}>
          <h1 className={styles.videoName}>{view.name}</h1>
          <p className={styles.timer}>{view.status}</p>
        </div>
        <Pip cameraOff={cameraOff} />
        <div className={styles.bottom}>
          {translationOff ? (
            <p className={styles.info} role="status">
              <Icon name="info" size={20} />
              Translation is off. You hear the original.
            </p>
          ) : (
            captions && view.captions && <Caption {...VIDEO_CAPTION} originalLang="uz" />
          )}
          <CallControls>
            <CallButton
              icon={muted ? "mic-off" : "mic"}
              label="Mute"
              active={muted}
              onClick={() => {
                setMuted((on) => !on);
              }}
            />
            <CallButton
              icon={cameraOff ? "video-off" : "video"}
              label="Camera off"
              active={cameraOff}
              onClick={() => {
                setCameraOff((on) => !on);
              }}
            />
            <CallButton
              icon="captions"
              label="Captions"
              active={captions}
              onClick={() => {
                setCaptions((on) => !on);
              }}
            />
            <CallButton icon="flip" label="Flip camera" />
            <CallButton icon="end" label="End call" tone="end" onClick={view.onEnd ?? back} />
          </CallControls>
        </div>
      </div>
    </main>
  );
}

function VoiceCall({ state, view = MOCK_VOICE }: { state: CallState; view?: CallView }) {
  const { go } = useNav();
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [translation, setTranslation] = useState(true);
  const reconnecting = state === "voice-reconnecting";
  return (
    <main className={styles.screen}>
      {reconnecting && <Reconnecting />}
      <div className={styles.body}>
        <div className={styles.callTop}>
          <Avatar name={view.name} size="xl" speaking={!reconnecting} />
          <h1 className={styles.callName}>{view.name}</h1>
          <p className={styles.sub}>
            {view.status} · {translation ? "translating" : "original voice"}
          </p>
        </div>
        <div className={styles.bottom}>
          {view.captions && <Caption {...VOICE_CAPTION} originalLang="uz" tone="light" />}
          <CallControls>
            <CallButton
              icon={muted ? "mic-off" : "mic"}
              label="Mute"
              active={muted}
              onClick={() => {
                setMuted((on) => !on);
              }}
            />
            <CallButton
              icon="volume"
              label="Speaker"
              active={speaker}
              onClick={() => {
                setSpeaker((on) => !on);
              }}
            />
            <CallButton
              icon="translate"
              label="Translation"
              active={translation}
              onClick={() => {
                setTranslation((on) => !on);
              }}
            />
            <CallButton
              icon="end"
              label="End call"
              tone="end"
              onClick={() => {
                if (view.onEnd) view.onEnd();
                else go({ screen: "call", state: "voice-ended" }, { replace: true });
              }}
            />
          </CallControls>
        </div>
      </div>
    </main>
  );
}

function CallEnded({ view = MOCK_VOICE }: { view?: CallView }) {
  const { back } = useNav();
  return (
    <main className={styles.screen}>
      <div className={cx(styles.body, styles.ended)}>
        <div className={styles.callTop}>
          <Avatar name={view.name} size="xl" />
          <h1 className={styles.callName}>{view.name}</h1>
          <p className={styles.sub} role="status">
            Call ended · {view.status}
          </p>
        </div>
        <Button variant="secondary" icon="chat" onClick={back}>
          Back to chat
        </Button>
      </div>
    </main>
  );
}

/** Seconds since `from`, ticking once a second (null while there's no start yet). */
function useElapsed(from: string | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!from) return;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [from]);
  return from ? Math.max(0, Math.floor((now - Date.parse(from)) / 1000)) : null;
}

const FINAL_WORDS: Partial<Record<PublicCall["state"], string>> = {
  declined: "Declined",
  busy: "Busy",
  missed: "No answer",
  cancelled: "Cancelled",
};

/** A real call: its state from the API and Realtime. Audio and video come with LiveKit. */
function LiveCall({ callId }: { callId: string }) {
  const { auth } = useServices();
  const call = useCall(callId);
  const action = useCallAction(callId);
  const chats = useConversations();
  const elapsed = useElapsed(call.data?.answeredAt ?? null);
  if (!call.data) {
    return (
      <CallEnded
        view={{
          name: "",
          status: call.isError ? call.error.message : "Connecting…",
          captions: false,
        }}
      />
    );
  }
  const c = call.data;
  const name = chats.data?.find((chat) => chat.id === c.conversationId)?.other.name ?? "";
  if (c.state !== "ringing" && c.state !== "accepted") {
    const status =
      c.state === "ended"
        ? `Call ended · ${duration(c.seconds ?? 0)}`
        : (FINAL_WORDS[c.state] ?? "Call ended");
    return <CallEnded view={{ name, status, captions: false }} />;
  }
  const iCalled = c.callerId === auth.userId();
  const view: CallView = {
    name,
    status: elapsed === null ? "Ringing…" : duration(elapsed),
    captions: false,
    onEnd: () => {
      action.mutate(c.state === "ringing" && iCalled ? "cancel" : "end");
    },
  };
  return c.type === "video" ? (
    <VideoCall state="video" view={view} />
  ) : (
    <VoiceCall state="voice" view={view} />
  );
}

/** In a call (SPEC 4.19): video with PiP, or voice with the speaking ring; captions on by default. */
export function CallScreen({ state }: { state?: CallState }) {
  const callId = useNav().route.params?.callId;
  if (!state && callId) return <LiveCall callId={callId} />;
  state ??= "video";
  if (state === "voice-ended") return <CallEnded />;
  if (state.startsWith("voice")) return <VoiceCall state={state} />;
  return <VideoCall state={state} />;
}
