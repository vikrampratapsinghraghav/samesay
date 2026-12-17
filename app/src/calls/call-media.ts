/** Where the room connection is: what the screen shows above the call. */
export type RoomState = "connecting" | "connected" | "reconnecting" | "ended";

/** What a room tells the screen while you're in it. */
export type RoomEvent =
  | { type: "state"; state: RoomState }
  /** Their camera started, stopped or was turned off. */
  | { type: "remote-video"; on: boolean }
  /** The browser won't play their audio until you tap (call `startAudio` from the tap). */
  | { type: "audio-blocked"; blocked: boolean }
  /** The camera couldn't start (refused, missing, busy); the call carries on as audio. */
  | { type: "camera-failed"; error: unknown };

/** One call room you're in. Every method is safe to call after leaving. */
export type CallRoom = {
  setMic: (on: boolean) => Promise<void>;
  setCamera: (on: boolean) => Promise<void>;
  flipCamera: () => Promise<void>;
  /** Shows your camera (`local`) or theirs (`remote`) in the element; returns undo. */
  showVideo: (who: "local" | "remote", element: HTMLVideoElement) => () => void;
  startAudio: () => Promise<void>;
  leave: () => Promise<void>;
};

export type JoinOptions = {
  url: string;
  token: string;
  /** Turn the camera on as you join (video calls). */
  video: boolean;
  onEvent: (event: RoomEvent) => void;
};

/** Joins call rooms: LiveKit in the app, a fake in mock mode and tests. */
export type CallMedia = { join: (options: JoinOptions) => Promise<CallRoom> };

function errorName(error: unknown): unknown {
  return typeof error === "object" && error !== null && "name" in error ? error.name : null;
}

/** Why the microphone or camera didn't start, in words for the person on the call. */
export function mediaProblem(error: unknown, device: string): string | null {
  const name = errorName(error);
  if (name === "NotAllowedError" || name === "SecurityError") {
    return `Allow the ${device} for Samesay in Settings, then try again.`;
  }
  if (name === "NotFoundError") return `No ${device} found on this device.`;
  if (name === "NotReadableError")
    return `Another app is using the ${device}. Close it, then try again.`;
  return null;
}
