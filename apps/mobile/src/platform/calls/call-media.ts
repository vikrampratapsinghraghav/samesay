import type { Caption } from "@samesay/contracts";
import type { ComponentType } from "react";
import type { StyleProp, ViewStyle } from "react-native";

/** Where the room connection is: what the call screen shows above the call. */
export type RoomState = "connecting" | "connected" | "reconnecting" | "ended";

/** What a room tells the call screen while you're in it. */
export type RoomEvent =
  | { type: "state"; state: RoomState }
  /** Their camera started, stopped or was turned off. */
  | { type: "remote-video"; on: boolean }
  /** The camera couldn't start (refused, busy); the call carries on as audio. */
  | { type: "camera-failed"; error: unknown }
  /** One spoken sentence, from the translator. */
  | { type: "caption"; caption: Caption }
  /** The translator stopped for this call (budget used up); you hear the original now. */
  | { type: "translation-stopped" };

/** A video to show: opaque outside the platform folder. */
export type VideoSource = { readonly id: string };

/** One call room you're in. Every method is safe to call after leaving. */
export type CallRoom = {
  setMic: (on: boolean) => Promise<void>;
  setCamera: (on: boolean) => Promise<void>;
  flipCamera: () => Promise<void>;
  /** Loudspeaker on, or back to the earpiece (or headphones and Bluetooth when connected). */
  setSpeaker: (on: boolean) => Promise<void>;
  /** Hear their voice translated (when the translator is in the call) or as they said it. */
  setTranslate: (on: boolean) => void;
  /** Your camera or theirs, null while there's none. */
  video: (who: "local" | "remote") => VideoSource | null;
  leave: () => Promise<void>;
};

export type JoinOptions = {
  url: string;
  token: string;
  /** Your user id: the translator names your translation track after it. */
  me: string;
  /** Turn the camera on as you join (video calls). */
  video: boolean;
  translate: boolean;
  onEvent: (event: RoomEvent) => void;
};

export type CallVideoProps = {
  source: VideoSource;
  label: string;
  mirror?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Joins call rooms (LiveKit on the phone, a fake in tests and mock mode) and shows their video. */
export type CallMedia = {
  join: (options: JoinOptions) => Promise<CallRoom>;
  /** CallKit gave (true) or took back (false) the audio session; the mic and speaker follow it. */
  systemAudio: (active: boolean) => void;
  Video: ComponentType<CallVideoProps>;
};

function errorName(error: unknown): unknown {
  return typeof error === "object" && error !== null && "name" in error ? error.name : null;
}

/** Why the microphone or camera didn't start, in words for the person on the call. */
export function mediaProblem(error: unknown, device: string): string | null {
  const name = errorName(error);
  if (name === "NotAllowedError" || name === "SecurityError") {
    return `Allow the ${device} for Samesay in Settings, then try again.`;
  }
  if (name === "NotFoundError") return `No ${device} found on this phone.`;
  if (name === "NotReadableError") {
    return `Another app is using the ${device}. Close it, then try again.`;
  }
  return null;
}
