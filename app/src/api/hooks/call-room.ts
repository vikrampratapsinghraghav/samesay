/** The call room: real audio and video while you're in a call (docs/design/16-call-media.md). */
import { isApiError } from "@samesay/core";
import type { PublicCall } from "@samesay/contracts";
import { useCallback, useEffect, useState } from "react";
import { mediaProblem, type CallRoom, type RoomState } from "../../calls/call-media.ts";
import { useServices } from "../provider.tsx";

export type CallRoomView = {
  /** "waiting" until you should be in the room (the callee before answering). */
  state: RoomState | "waiting" | "failed";
  /** Why the call can't connect (with Try again). */
  error: string | null;
  /** A problem the call carries on through, like a camera that didn't start. */
  notice: string | null;
  room: CallRoom | null;
  mic: boolean;
  camera: boolean;
  /** Which camera you're showing: your own view is mirrored only for the front one. */
  facing: "user" | "environment";
  remoteVideo: boolean;
  audioBlocked: boolean;
  toggleMic: () => void;
  toggleCamera: () => void;
  flip: () => void;
  startAudio: () => void;
  retry: () => void;
};

/** One try at being in the room. A new try (another call, Try again) starts from fresh. */
type Session = Pick<
  CallRoomView,
  "error" | "notice" | "room" | "mic" | "camera" | "facing" | "remoteVideo" | "audioBlocked"
> & {
  key: string;
  state: RoomState | "failed";
};

function fresh(key: string, video: boolean): Session {
  return {
    key,
    state: "connecting",
    error: null,
    notice: null,
    room: null,
    mic: true,
    camera: video,
    facing: "user",
    remoteVideo: false,
    audioBlocked: false,
  };
}

/** The caller from the first ring; the callee once they've answered. */
function shouldBeInRoom(call: PublicCall | undefined, me: string | null): boolean {
  if (!call) return false;
  return call.state === "accepted" || (call.state === "ringing" && call.callerId === me);
}

function joinError(error: unknown): string {
  return (
    mediaProblem(error, "microphone") ??
    (isApiError(error) ? error.message : "Couldn't connect the call. Try again.")
  );
}

function cameraNotice(error: unknown): string {
  return mediaProblem(error, "camera") ?? "Your camera didn't start.";
}

/** Joins the call's room while you should be in it and leaves when you shouldn't. */
export function useCallRoom(call: PublicCall | undefined): CallRoomView {
  const { api, auth, media } = useServices();
  const callId = call?.id;
  const video = call?.type === "video";
  const [attempt, setAttempt] = useState(0);
  const key = callId && shouldBeInRoom(call, auth.userId()) ? `${callId}:${String(attempt)}` : null;
  const [stored, setStored] = useState<Session | null>(null);
  const session = key === null ? null : stored?.key === key ? stored : fresh(key, video);

  const update = useCallback(
    (forKey: string, patch: Partial<Session>) => {
      setStored((prev) => ({ ...(prev?.key === forKey ? prev : fresh(forKey, video)), ...patch }));
    },
    [video],
  );

  useEffect(() => {
    if (key === null || !callId) return;
    const stop = new AbortController();
    // A function, so TypeScript doesn't assume it's still false after an await.
    const stopped = () => stop.signal.aborted;
    let joined: CallRoom | null = null;
    void (async () => {
      try {
        const { token, url } = await api.joinCall(callId);
        if (stopped()) return;
        joined = await media.join({
          url,
          token,
          video,
          onEvent: (event) => {
            if (stopped()) return;
            if (event.type === "state") update(key, { state: event.state });
            else if (event.type === "remote-video") update(key, { remoteVideo: event.on });
            else if (event.type === "audio-blocked") update(key, { audioBlocked: event.blocked });
            else update(key, { camera: false, notice: cameraNotice(event.error) });
          },
        });
        if (stopped()) void joined.leave();
        else update(key, { room: joined });
      } catch (cause) {
        if (!stopped()) update(key, { state: "failed", error: joinError(cause) });
      }
    })();
    return () => {
      stop.abort();
      void joined?.leave();
    };
  }, [api, media, callId, key, video, update]);

  const toggleMic = useCallback(() => {
    if (!session) return;
    const { key: forKey, mic } = session;
    update(forKey, { mic: !mic });
    session.room?.setMic(!mic).catch((cause: unknown) => {
      update(forKey, { mic, notice: mediaProblem(cause, "microphone") });
    });
  }, [session, update]);
  const toggleCamera = useCallback(() => {
    if (!session) return;
    const { key: forKey, camera } = session;
    update(forKey, { camera: !camera, notice: null });
    session.room?.setCamera(!camera).catch((cause: unknown) => {
      update(forKey, { camera, notice: cameraNotice(cause) });
    });
  }, [session, update]);
  const flip = useCallback(() => {
    if (!session?.room) return;
    update(session.key, { facing: session.facing === "user" ? "environment" : "user" });
    void session.room.flipCamera();
  }, [session, update]);
  const startAudio = useCallback(() => {
    if (!session?.room) return;
    const forKey = session.key;
    void session.room.startAudio().then(() => {
      update(forKey, { audioBlocked: false });
    });
  }, [session, update]);
  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  return {
    state: session?.state ?? "waiting",
    error: session?.error ?? null,
    notice: session?.notice ?? null,
    room: session?.room ?? null,
    mic: session?.mic ?? true,
    camera: session?.camera ?? video,
    facing: session?.facing ?? "user",
    remoteVideo: session?.remoteVideo ?? false,
    audioBlocked: session?.audioBlocked ?? false,
    toggleMic,
    toggleCamera,
    flip,
    startAudio,
    retry,
  };
}
