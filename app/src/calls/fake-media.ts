import type { CallMedia, RoomEvent } from "./call-media.ts";

/** One room the fake joined: what was asked of it, and a way to send it events. */
export type FakeRoom = {
  token: string;
  video: boolean;
  mic: boolean;
  camera: boolean;
  flips: number;
  left: boolean;
  emit: (event: RoomEvent) => void;
};

/** For mock mode and tests: joins at once, plays nothing, or refuses the microphone or camera. */
export function createFakeMedia({
  denied = false,
  cameraDenied = false,
}: { denied?: boolean; cameraDenied?: boolean } = {}): CallMedia & {
  rooms: FakeRoom[];
} {
  const rooms: FakeRoom[] = [];
  return {
    rooms,
    join: ({ token, video, onEvent }) => {
      if (denied) return Promise.reject(new DOMException("Microphone refused", "NotAllowedError"));
      const room: FakeRoom = {
        token,
        video,
        mic: true,
        camera: video && !cameraDenied,
        flips: 0,
        left: false,
        emit: (event) => {
          if (!room.left) onEvent(event);
        },
      };
      rooms.push(room);
      onEvent({ type: "state", state: "connected" });
      const refusal = () => new DOMException("Camera refused", "NotAllowedError");
      if (video && cameraDenied) onEvent({ type: "camera-failed", error: refusal() });
      const unlessLeft = (change: () => void) => {
        if (!room.left) change();
        return Promise.resolve();
      };
      return Promise.resolve({
        setMic: (on) =>
          unlessLeft(() => {
            room.mic = on;
          }),
        setCamera: (on) =>
          on && cameraDenied
            ? Promise.reject(refusal())
            : unlessLeft(() => {
                room.camera = on;
              }),
        flipCamera: () =>
          unlessLeft(() => {
            room.flips += 1;
          }),
        showVideo: () => () => undefined,
        startAudio: () => Promise.resolve(),
        leave: () =>
          unlessLeft(() => {
            onEvent({ type: "state", state: "ended" });
            room.left = true;
          }),
      });
    },
  };
}
