import { View } from "react-native";
import type { CallKitEvent, CallKitPort } from "./callkit.ts";
import type { CallMedia, CallRoom, JoinOptions } from "./call-media.ts";

/** A room that only remembers what it was told, for tests and mock mode. */
export type FakeRoom = CallRoom & {
  options: JoinOptions;
  mic: boolean;
  camera: boolean;
  speaker: boolean;
  translate: boolean;
  left: boolean;
};

/** Call media with no network: joins at once (or fails with `failJoin`) and shows grey video. */
export function createFakeMedia({ failJoin }: { failJoin?: Error } = {}) {
  const rooms: FakeRoom[] = [];
  const systemAudio: boolean[] = [];
  const media: CallMedia = {
    systemAudio: (active) => {
      systemAudio.push(active);
    },
    join: (options) => {
      if (failJoin !== undefined) return Promise.reject(failJoin);
      const room: FakeRoom = {
        options,
        mic: true,
        camera: options.video,
        speaker: options.video,
        translate: options.translate,
        left: false,
        setMic: (on) => {
          room.mic = on;
          return Promise.resolve();
        },
        setCamera: (on) => {
          room.camera = on;
          return Promise.resolve();
        },
        flipCamera: () => Promise.resolve(),
        setSpeaker: (on) => {
          room.speaker = on;
          return Promise.resolve();
        },
        setTranslate: (on) => {
          room.translate = on;
        },
        video: (who) => (who === "local" && room.camera ? { id: "local" } : null),
        leave: () => {
          room.left = true;
          return Promise.resolve();
        },
      };
      rooms.push(room);
      options.onEvent({ type: "state", state: "connected" });
      return Promise.resolve(room);
    },
    Video: ({ label, style }) => (
      <View style={style} accessible accessibilityRole="image" accessibilityLabel={label} />
    ),
  };
  return { media, rooms, systemAudio };
}

type Recorded =
  | { kind: "incoming" | "outgoing"; id: string; name: string; video: boolean }
  | { kind: "connected" | "end"; id: string }
  | { kind: "ended"; id: string; reason: string }
  | { kind: "muted"; id: string; muted: boolean };

/** A call screen that records what the app asked of it; `emit` acts as the person tapping it. */
export function createFakeCallKit() {
  const listeners = new Set<(event: CallKitEvent) => void>();
  const log: Recorded[] = [];
  const callKit: CallKitPort = {
    showIncoming: (call) => log.push({ kind: "incoming", ...call }),
    startOutgoing: (call) => log.push({ kind: "outgoing", ...call }),
    connected: (id) => log.push({ kind: "connected", id }),
    end: (id) => log.push({ kind: "end", id }),
    ended: (id, reason) => log.push({ kind: "ended", id, reason }),
    setMuted: (id, muted) => log.push({ kind: "muted", id, muted }),
    onEvent: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    voipToken: () => Promise.resolve(null),
  };
  const emit = (event: CallKitEvent) => {
    for (const listener of listeners) listener(event);
  };
  return { callKit, log, emit };
}
