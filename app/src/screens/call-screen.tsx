import { useState } from "react";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { CallButton, CallControls } from "../components/ui/call-controls.tsx";
import { Caption } from "../components/ui/caption.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { Icon } from "../design/icon.tsx";
import { cx } from "../lib/cx.ts";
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

function VideoCall({ state }: { state: CallState }) {
  const { back } = useNav();
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(state === "video-camera-off");
  const [captions, setCaptions] = useState(true);
  const translationOff = state === "video-translation-off";
  return (
    <main className={cx(styles.screen, styles.video)}>
      <div className={styles.remote} role="img" aria-label={`${THEM}'s video`} />
      {state === "video-reconnecting" && <Reconnecting />}
      <div className={styles.body}>
        <div className={styles.videoTop}>
          <h1 className={styles.videoName}>{THEM}</h1>
          <p className={styles.timer}>{VIDEO_TIMER}</p>
        </div>
        <Pip cameraOff={cameraOff} />
        <div className={styles.bottom}>
          {translationOff ? (
            <p className={styles.info} role="status">
              <Icon name="info" size={20} />
              Translation is off. You hear the original.
            </p>
          ) : (
            captions && <Caption {...VIDEO_CAPTION} originalLang="uz" />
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
            <CallButton icon="end" label="End call" tone="end" onClick={back} />
          </CallControls>
        </div>
      </div>
    </main>
  );
}

function VoiceCall({ state }: { state: CallState }) {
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
          <Avatar name={THEM} size="xl" speaking={!reconnecting} />
          <h1 className={styles.callName}>{THEM}</h1>
          <p className={styles.sub}>
            {VOICE_TIMER} · {translation ? "translating" : "original voice"}
          </p>
        </div>
        <div className={styles.bottom}>
          <Caption {...VOICE_CAPTION} originalLang="uz" tone="light" />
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
                go({ screen: "call", state: "voice-ended" }, { replace: true });
              }}
            />
          </CallControls>
        </div>
      </div>
    </main>
  );
}

function CallEnded() {
  const { back } = useNav();
  return (
    <main className={styles.screen}>
      <div className={cx(styles.body, styles.ended)}>
        <div className={styles.callTop}>
          <Avatar name={THEM} size="xl" />
          <h1 className={styles.callName}>{THEM}</h1>
          <p className={styles.sub} role="status">
            Call ended · {VOICE_TIMER}
          </p>
        </div>
        <Button variant="secondary" icon="chat" onClick={back}>
          Back to chat
        </Button>
      </div>
    </main>
  );
}

/** In a call (SPEC 4.19): video with PiP, or voice with the speaking ring; captions on by default. */
export function CallScreen({ state = "video" }: { state?: CallState }) {
  if (state === "voice-ended") return <CallEnded />;
  if (state.startsWith("voice")) return <VoiceCall state={state} />;
  return <VideoCall state={state} />;
}
