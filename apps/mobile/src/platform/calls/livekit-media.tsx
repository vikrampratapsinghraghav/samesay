import { AudioSession, registerGlobals, VideoTrack } from "@livekit/react-native";
import { RTCAudioSession } from "@livekit/react-native-webrtc";
import { CAPTIONS_TOPIC, captionSchema, TRANSLATION_STATUS_TOPIC } from "@samesay/contracts";
import {
  ConnectionState,
  Room,
  RoomEvent as LkEvent,
  Track,
  type Participant,
  type TrackPublication,
} from "livekit-client";
import type { ComponentProps } from "react";
import { View } from "react-native";
import { audioToHear } from "./audio-plan.ts";
import { pauseCameraInBackground } from "./background-camera.ts";
import type {
  CallMedia,
  CallRoom,
  CallVideoProps,
  JoinOptions,
  RoomEvent,
  RoomState,
  VideoSource,
} from "./call-media.ts";

const STATES: Record<ConnectionState, RoomState> = {
  [ConnectionState.Connecting]: "connecting",
  [ConnectionState.Connected]: "connected",
  [ConnectionState.Reconnecting]: "reconnecting",
  [ConnectionState.SignalReconnecting]: "reconnecting",
  [ConnectionState.Disconnected]: "ended",
};

const FILL = { flex: 1 };

type TrackRef = NonNullable<ComponentProps<typeof VideoTrack>["trackRef"]>;
// What each VideoSource shows; sources stay opaque outside this file.
const refs = new WeakMap<VideoSource, TrackRef>();

function sourceOf(participant: Participant, publication: TrackPublication): VideoSource {
  const source = { id: publication.trackSid };
  refs.set(source, { participant, publication, source: publication.source });
  return source;
}

/** A caption or the translator's status from a data message; anything odd is dropped. */
export function dataEvent(payload: Uint8Array, topic: string | undefined): RoomEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(payload));
  } catch {
    return null;
  }
  if (topic === CAPTIONS_TOPIC) {
    const caption = captionSchema.safeParse(value);
    return caption.success ? { type: "caption", caption: caption.data } : null;
  }
  const stopped =
    topic === TRANSLATION_STATUS_TOPIC &&
    typeof value === "object" &&
    value !== null &&
    "state" in value &&
    value.state === "limit-reached";
  return stopped ? { type: "translation-stopped" } : null;
}

function CallVideo({ source, label, mirror = false, style }: CallVideoProps) {
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={label}>
      <VideoTrack trackRef={refs.get(source)} mirror={mirror} objectFit="cover" style={FILL} />
    </View>
  );
}

/** Subscribes to just what you should hear (audio-plan.ts) and every camera. */
function route(room: Room, me: string, translate: boolean) {
  const pubs = [...room.remoteParticipants.values()].flatMap((p) => [
    ...p.trackPublications.values(),
  ]);
  const audio = pubs.filter((pub) => pub.kind === Track.Kind.Audio);
  const hear = audioToHear(
    audio.map((pub) => ({ name: pub.trackName })),
    me,
    translate,
  );
  for (const pub of audio) pub.setSubscribed(hear.has(pub.trackName));
  for (const pub of pubs) if (pub.kind === Track.Kind.Video) pub.setSubscribed(true);
}

function remoteCamera(room: Room) {
  for (const participant of room.remoteParticipants.values()) {
    const pub = participant.getTrackPublication(Track.Source.Camera);
    if (pub?.isSubscribed && !pub.isMuted) return sourceOf(participant, pub);
  }
  return null;
}

type Live = { translate: boolean; facing: "user" | "environment"; left: boolean };

function listen(room: Room, live: Live, { me, onEvent }: JoinOptions) {
  const reroute = () => {
    route(room, me, live.translate);
  };
  const cameraChanged = () => {
    onEvent({ type: "remote-video", on: remoteCamera(room) !== null });
  };
  room
    .on(LkEvent.ConnectionStateChanged, (state: ConnectionState) => {
      onEvent({ type: "state", state: STATES[state] });
    })
    .on(LkEvent.TrackPublished, reroute)
    .on(LkEvent.TrackUnpublished, reroute)
    .on(LkEvent.TrackSubscribed, cameraChanged)
    .on(LkEvent.TrackUnsubscribed, cameraChanged)
    .on(LkEvent.TrackMuted, cameraChanged)
    .on(LkEvent.TrackUnmuted, cameraChanged)
    .on(LkEvent.DataReceived, (payload, _from, _kind, topic) => {
      const event = dataEvent(payload, topic);
      if (event?.type === "translation-stopped") {
        live.translate = false;
        reroute();
      }
      if (event) onEvent(event);
    });
}

function controls(room: Room, live: Live, me: string): CallRoom {
  const local = room.localParticipant;
  const unlessLeft = async (change: () => Promise<unknown>) => {
    if (!live.left) await change();
  };
  return {
    setMic: (on) => unlessLeft(() => local.setMicrophoneEnabled(on)),
    setCamera: (on) => unlessLeft(() => local.setCameraEnabled(on, { facingMode: live.facing })),
    flipCamera: () =>
      unlessLeft(async () => {
        live.facing = live.facing === "user" ? "environment" : "user";
        const camera = local.getTrackPublication(Track.Source.Camera)?.videoTrack;
        await camera?.restartTrack({ facingMode: live.facing });
      }),
    setSpeaker: (on) =>
      unlessLeft(() => AudioSession.selectAudioOutput(on ? "force_speaker" : "default")),
    setTranslate: (on) => {
      live.translate = on;
      if (!live.left) route(room, me, on);
    },
    video: (who) => {
      if (who === "remote") return remoteCamera(room);
      const pub = local.getTrackPublication(Track.Source.Camera);
      return pub && !pub.isMuted ? sourceOf(local, pub) : null;
    },
    leave: async () => {
      if (live.left) return;
      live.left = true;
      await room.disconnect();
      await AudioSession.stopAudioSession();
    },
  };
}

async function join(options: JoinOptions): Promise<CallRoom> {
  const room = new Room({ adaptiveStream: true, dynacast: true });
  const live: Live = { translate: options.translate, facing: "user", left: false };
  listen(room, live, options);
  const call = controls(room, live, options.me);
  try {
    await AudioSession.startAudioSession();
    await room.connect(options.url, options.token, { autoSubscribe: false });
    options.onEvent({ type: "state", state: "connected" });
    route(room, options.me, live.translate);
    await room.localParticipant.setMicrophoneEnabled(true);
  } catch (error) {
    await call.leave();
    throw error;
  }
  if (options.video) {
    // Without a camera the call still works: carry on as audio and say why.
    await room.localParticipant
      .setCameraEnabled(true, { facingMode: "user" })
      .catch((error: unknown) => {
        options.onEvent({ type: "camera-failed", error });
      });
  }
  const stopPausing = pauseCameraInBackground({
    cameraOn: () => room.localParticipant.isCameraEnabled,
    setCamera: call.setCamera,
  });
  return {
    ...call,
    leave: async () => {
      stopPausing();
      await call.leave();
    },
  };
}

/** Call rooms on LiveKit: the only file that imports livekit-client. */
export function createLiveKitMedia(): CallMedia {
  registerGlobals();
  return {
    Video: CallVideo,
    join,
    // LiveKit's CallKit advice: WebRTC's audio follows the session CallKit activates.
    systemAudio: (active) => {
      if (active) RTCAudioSession.audioSessionDidActivate();
      else RTCAudioSession.audioSessionDidDeactivate();
    },
  };
}
