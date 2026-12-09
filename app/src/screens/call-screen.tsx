import { useEffect, useState } from "react";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { CallButton, CallControls } from "../components/ui/call-controls.tsx";
import { Caption } from "../components/ui/caption.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { Icon } from "../design/icon.tsx";
import { cx } from "../lib/cx.ts";
import type { PublicCall } from "@samesay/contracts";
import { useCallRoom, type CallRoomView } from "../api/hooks/call-room.ts";
import { useCall, useCallAction } from "../api/hooks/calls.ts";
import { useConversations } from "../api/hooks/chats.ts";
import { useServices } from "../api/provider.tsx";
import { duration } from "../lib/format-time.ts";
import { useNav } from "../lib/nav.tsx";
import { RoomVideo } from "../calls/room-video.tsx";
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

function Pip({ cameraOff, live }: { cameraOff: boolean; live?: CallRoomView | undefined }) {
  if (!cameraOff && live) {
    return (
      <RoomVideo
        room={live.room}
        who="local"
        on
        className={cx(styles.pip, styles.pipVideo, live.facing === "user" && styles.mirror)}
        label="Your video"
      />
    );
  }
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
  /** Captions need the translator; real calls don't have it yet. */
  captions: boolean;
  /** Without it, End goes back (gallery). */
  onEnd?: () => void;
  /** A real call's room: real mic, camera and their video. Without it, the gallery's stand-ins. */
  live?: CallRoomView;
};

/** Their video full screen, or their avatar while their camera is off. */
function Remote({ view }: { view: CallView }) {
  const { live } = view;
  if (!live)
    return <div className={styles.remote} role="img" aria-label={`${view.name}'s video`} />;
  return (
    <div className={cx(styles.remote, styles.remoteLive)}>
      {live.remoteVideo ? (
        <RoomVideo
          room={live.room}
          who="remote"
          on
          className={styles.fill}
          label={`${view.name}'s video`}
        />
      ) : (
        <Avatar name={view.name} size="xl" />
      )}
    </div>
  );
}

/**
 * Why the call can't connect or dropped (with Try again), a problem it carries on through,
 * or a tap to let the browser play sound.
 */
function LiveNotice({ live }: { live: CallRoomView | undefined }) {
  const failure = live?.error ?? (live?.state === "ended" ? "The call dropped." : null);
  if (live && failure) {
    return (
      <div className={styles.notice} role="alert">
        <p className={styles.noticeText}>{failure}</p>
        <Button variant="secondary" onClick={live.retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (live?.notice) {
    return (
      <p className={styles.info} role="status">
        <Icon name="info" size={20} />
        {live.notice}
      </p>
    );
  }
  if (live?.audioBlocked) {
    return (
      <Button variant="secondary" icon="volume" onClick={live.startAudio}>
        Turn on sound
      </Button>
    );
  }
  return null;
}

const MOCK_VIDEO: CallView = { name: THEM, status: VIDEO_TIMER, captions: true };
const MOCK_VOICE: CallView = { name: THEM, status: VOICE_TIMER, captions: true };

function VideoCall({ state, view = MOCK_VIDEO }: { state: CallState; view?: CallView }) {
  const { back } = useNav();
  const { live } = view;
  const [mutedHere, setMuted] = useState(false);
  const [cameraOffHere, setCameraOff] = useState(state === "video-camera-off");
  const [captions, setCaptions] = useState(true);
  const muted = live ? !live.mic : mutedHere;
  const cameraOff = live ? !live.camera : cameraOffHere;
  const translationOff = state === "video-translation-off";
  const reconnecting = live ? live.state === "reconnecting" : state === "video-reconnecting";
  return (
    <main className={cx(styles.screen, styles.video)}>
      <Remote view={view} />
      {reconnecting && <Reconnecting />}
      <div className={styles.body}>
        <div className={styles.videoTop}>
          <h1 className={styles.videoName}>{view.name}</h1>
          <p className={styles.timer}>{view.status}</p>
        </div>
        <Pip cameraOff={cameraOff} live={live} />
        <div className={styles.bottom}>
          <LiveNotice live={live} />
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
                if (live) live.toggleMic();
                else setMuted((on) => !on);
              }}
            />
            <CallButton
              icon={cameraOff ? "video-off" : "video"}
              label="Camera off"
              active={cameraOff}
              onClick={() => {
                if (live) live.toggleCamera();
                else setCameraOff((on) => !on);
              }}
            />
            {!live && (
              <CallButton
                icon="captions"
                label="Captions"
                active={captions}
                onClick={() => {
                  setCaptions((on) => !on);
                }}
              />
            )}
            <CallButton icon="flip" label="Flip camera" onClick={live?.flip} />
            <CallButton icon="end" label="End call" tone="end" onClick={view.onEnd ?? back} />
          </CallControls>
        </div>
      </div>
    </main>
  );
}

function VoiceCall({ state, view = MOCK_VOICE }: { state: CallState; view?: CallView }) {
  const { go } = useNav();
  const { live } = view;
  const [mutedHere, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [translation, setTranslation] = useState(true);
  const muted = live ? !live.mic : mutedHere;
  const reconnecting = live ? live.state === "reconnecting" : state === "voice-reconnecting";
  return (
    <main className={styles.screen}>
      {reconnecting && <Reconnecting />}
      <div className={styles.body}>
        <div className={styles.callTop}>
          <Avatar name={view.name} size="xl" speaking={!live && !reconnecting} />
          <h1 className={styles.callName}>{view.name}</h1>
          <p className={styles.sub}>
            {live
              ? view.status
              : `${view.status} · ${translation ? "translating" : "original voice"}`}
          </p>
        </div>
        <div className={styles.bottom}>
          <LiveNotice live={live} />
          {view.captions && <Caption {...VOICE_CAPTION} originalLang="uz" tone="light" />}
          <CallControls>
            <CallButton
              icon={muted ? "mic-off" : "mic"}
              label="Mute"
              active={muted}
              onClick={() => {
                if (live) live.toggleMic();
                else setMuted((on) => !on);
              }}
            />
            {!live && (
              <CallButton
                icon="volume"
                label="Speaker"
                active={speaker}
                onClick={() => {
                  setSpeaker((on) => !on);
                }}
              />
            )}
            {!live && (
              <CallButton
                icon="translate"
                label="Translation"
                active={translation}
                onClick={() => {
                  setTranslation((on) => !on);
                }}
              />
            )}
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

/** A real call: its state from the API and Realtime, audio and video from its room. */
function LiveCall({ callId }: { callId: string }) {
  const { auth } = useServices();
  const call = useCall(callId);
  const room = useCallRoom(call.data);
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
    status:
      elapsed === null
        ? "Ringing…"
        : room.state === "connecting"
          ? "Connecting…"
          : duration(elapsed),
    captions: false,
    live: room,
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
