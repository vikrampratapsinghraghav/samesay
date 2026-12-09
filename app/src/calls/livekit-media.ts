import {
  ConnectionState,
  Room,
  RoomEvent as LkEvent,
  Track,
  type RemoteTrack,
} from "livekit-client";
import type { CallMedia, RoomState } from "./call-media.ts";

const STATES: Record<ConnectionState, RoomState> = {
  [ConnectionState.Connecting]: "connecting",
  [ConnectionState.Connected]: "connected",
  [ConnectionState.Reconnecting]: "reconnecting",
  [ConnectionState.SignalReconnecting]: "reconnecting",
  [ConnectionState.Disconnected]: "ended",
};

type Facing = "user" | "environment";

/** Call rooms on LiveKit: the only file that imports livekit-client. */
export function createLiveKitMedia(): CallMedia {
  return {
    join: async ({ url, token, video, onEvent }) => {
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const audio = new Map<RemoteTrack, HTMLMediaElement>();
      let remoteVideo: RemoteTrack | undefined;
      let remoteElement: HTMLVideoElement | undefined;
      let facing: Facing = "user";
      let left = false;

      const camera = () =>
        room.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack;

      room
        .on(LkEvent.ConnectionStateChanged, (state: ConnectionState) => {
          onEvent({ type: "state", state: STATES[state] });
        })
        .on(LkEvent.TrackSubscribed, (track: RemoteTrack) => {
          if (track.kind === Track.Kind.Audio) {
            const element = track.attach();
            document.body.append(element);
            audio.set(track, element);
          } else if (track.kind === Track.Kind.Video) {
            remoteVideo = track;
            if (remoteElement) track.attach(remoteElement);
            onEvent({ type: "remote-video", on: !track.isMuted });
          }
        })
        .on(LkEvent.TrackUnsubscribed, (track: RemoteTrack) => {
          for (const element of track.detach()) element.remove();
          audio.delete(track);
          if (track === remoteVideo) {
            remoteVideo = undefined;
            onEvent({ type: "remote-video", on: false });
          }
        })
        .on(LkEvent.TrackMuted, (track: { kind: Track.Kind }) => {
          if (track === remoteVideo) onEvent({ type: "remote-video", on: false });
        })
        .on(LkEvent.TrackUnmuted, (track: { kind: Track.Kind }) => {
          if (track === remoteVideo) onEvent({ type: "remote-video", on: true });
        })
        .on(LkEvent.AudioPlaybackStatusChanged, () => {
          onEvent({ type: "audio-blocked", blocked: !room.canPlaybackAudio });
        });

      const leave = async () => {
        if (left) return;
        left = true;
        await room.disconnect();
        for (const element of audio.values()) element.remove();
        audio.clear();
      };

      try {
        await room.connect(url, token);
        onEvent({ type: "state", state: "connected" });
        await room.localParticipant.setMicrophoneEnabled(true);
      } catch (error) {
        await leave();
        throw error;
      }
      if (video) {
        // Without a camera the call still works: carry on as audio and say why.
        await room.localParticipant
          .setCameraEnabled(true, { facingMode: facing })
          .catch((error: unknown) => {
            onEvent({ type: "camera-failed", error });
          });
      }
      if (!room.canPlaybackAudio) onEvent({ type: "audio-blocked", blocked: true });

      const unlessLeft = async (change: () => Promise<unknown>) => {
        if (!left) await change();
      };
      return {
        setMic: (on) => unlessLeft(() => room.localParticipant.setMicrophoneEnabled(on)),
        setCamera: (on) =>
          unlessLeft(() => room.localParticipant.setCameraEnabled(on, { facingMode: facing })),
        flipCamera: () =>
          unlessLeft(async () => {
            facing = facing === "user" ? "environment" : "user";
            await camera()?.restartTrack({ facingMode: facing });
          }),
        showVideo: (who, element) => {
          const track = who === "local" ? camera() : remoteVideo;
          if (who === "remote") remoteElement = element;
          track?.attach(element);
          return () => {
            if (who === "remote") {
              remoteElement = undefined;
              remoteVideo?.detach(element);
            } else {
              camera()?.detach(element);
            }
          };
        },
        startAudio: () => room.startAudio(),
        leave,
      };
    },
  };
}
