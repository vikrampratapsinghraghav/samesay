import { isApiError, useServices, type Api } from "@samesay/core";
import type { Caption, PublicCall } from "@samesay/contracts";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import {
  mediaProblem,
  usePorts,
  type CallMedia,
  type CallRoom,
  type RoomEvent,
  type RoomState,
} from "../../../platform/index.ts";

type Session = {
  key: string;
  state: RoomState | "failed";
  /** Why the call can't connect (with Try again). */
  error: string | null;
  /** A problem the call carries on through, like a camera that didn't start. */
  notice: string | null;
  room: CallRoom | null;
  mic: boolean;
  camera: boolean;
  speaker: boolean;
  translate: boolean;
  remoteVideo: boolean;
  caption: Caption | null;
};

export type CallRoomView = Omit<Session, "key" | "state"> & {
  /** "waiting" until you should be in the room (the callee before answering). */
  state: Session["state"] | "waiting";
  toggleMic: () => void;
  toggleCamera: () => void;
  toggleSpeaker: () => void;
  toggleTranslate: () => void;
  flip: () => void;
  retry: () => void;
};

type Update = (key: string, patch: Partial<Session>) => void;

function fresh(key: string, video: boolean): Session {
  return {
    key,
    state: "connecting",
    error: null,
    notice: null,
    room: null,
    mic: true,
    camera: video,
    speaker: video,
    translate: true,
    remoteVideo: false,
    caption: null,
  };
}

/** The caller from the first ring; the callee once they've answered. */
const shouldBeInRoom = (call: PublicCall, me: string) =>
  call.state === "accepted" || (call.state === "ringing" && call.callerId === me);

const joinError = (error: unknown) =>
  mediaProblem(error, "microphone") ??
  (isApiError(error) ? error.message : "Couldn't connect the call. Try again.");

const cameraNotice = (error: unknown) =>
  mediaProblem(error, "camera") ?? "Your camera didn't start.";

const TRANSLATION_STOPPED = "Translation has stopped for this call. You hear the original voice.";

function patchFor(event: RoomEvent): Partial<Session> {
  switch (event.type) {
    case "state":
      return { state: event.state };
    case "remote-video":
      return { remoteVideo: event.on };
    case "camera-failed":
      return { camera: false, notice: cameraNotice(event.error) };
    case "caption":
      return { caption: event.caption };
    case "translation-stopped":
      return { translate: false, notice: TRANSLATION_STOPPED };
  }
}

type JoinArgs = { key: string | null; callId: string | undefined; me: string | null };

function useJoin(
  { key, callId, me }: JoinArgs,
  video: boolean,
  api: Api,
  media: CallMedia,
  update: Update,
) {
  useEffect(() => {
    if (key === null || !callId || !me) return;
    const stop = new AbortController();
    const stopped = () => stop.signal.aborted;
    let joined: CallRoom | null = null;
    void (async () => {
      try {
        const { token, url } = await api.joinCall(callId);
        if (stopped()) return;
        joined = await media.join({
          url,
          token,
          me,
          video,
          translate: true,
          onEvent: (event) => {
            if (!stopped()) update(key, patchFor(event));
          },
        });
        if (stopped()) {
          void joined.leave();
          return;
        }
        update(key, { room: joined });
        await joined.setSpeaker(video);
      } catch (cause) {
        if (!stopped()) update(key, { state: "failed", error: joinError(cause) });
      }
    })();
    return () => {
      stop.abort();
      void joined?.leave();
    };
  }, [api, media, callId, key, me, video, update]);
}

/** Joins the call's room while you should be in it, and leaves when you shouldn't. */
export function useCallRoom(call: PublicCall | undefined): CallRoomView {
  const { api, auth } = useServices();
  const { media, callKit } = usePorts().calls;
  const me = auth.userId();
  const video = call?.type === "video";
  const [attempt, setAttempt] = useState(0);
  const key = call && me && shouldBeInRoom(call, me) ? `${call.id}:${String(attempt)}` : null;
  const [stored, setStored] = useState<Session | null>(null);
  const session = key === null ? null : stored?.key === key ? stored : fresh(key, video);
  const update = useCallback<Update>(
    (forKey, patch) => {
      setStored((prev) => ({ ...(prev?.key === forKey ? prev : fresh(forKey, video)), ...patch }));
    },
    [video],
  );
  useJoin({ key, callId: call?.id, me }, video, api, media, update);
  const controls = controlsFor(session, update, (muted) => {
    if (call) callKit.setMuted(call.id, muted);
  });
  const onMute = useEffectEvent((muted: boolean) => {
    controls.setMic(!muted);
  });
  // Mute from the phone's call screen or a headset.
  useEffect(
    () =>
      callKit.onEvent((event) => {
        if (event.type === "mute" && event.callId === call?.id) onMute(event.muted);
      }),
    [callKit, call?.id],
  );
  const base = session ?? fresh("", video);
  return {
    ...base,
    state: session ? base.state : "waiting",
    ...controls,
    retry: () => {
      setAttempt((n) => n + 1);
    },
  };
}

type Field = "mic" | "camera" | "speaker";

/** Turns one device on or off at once, and back if the room refuses (with why). */
function makeToggle(session: Session | null, update: Update, reportMute: (muted: boolean) => void) {
  return (
      field: Field,
      apply: (room: CallRoom, on: boolean) => Promise<void>,
      problem: (cause: unknown) => string | null,
    ) =>
    (on?: boolean) => {
      if (!session) return;
      const { key, room } = session;
      const before = session[field];
      const next = on ?? !before;
      update(key, { [field]: next, notice: null });
      if (field === "mic") reportMute(!next);
      if (!room) return;
      apply(room, next).catch((cause: unknown) => {
        update(key, { [field]: before, notice: problem(cause) });
      });
    };
}

function controlsFor(
  session: Session | null,
  update: Update,
  reportMute: (muted: boolean) => void,
) {
  const toggle = makeToggle(session, update, reportMute);
  const setMic = toggle(
    "mic",
    (room, on) => room.setMic(on),
    (c) => mediaProblem(c, "microphone"),
  );
  return {
    setMic,
    toggleMic: () => {
      setMic();
    },
    toggleCamera: () => {
      toggle("camera", (room, on) => room.setCamera(on), cameraNotice)();
    },
    toggleSpeaker: () => {
      toggle(
        "speaker",
        (room, on) => room.setSpeaker(on),
        () => null,
      )();
    },
    toggleTranslate: () => {
      if (!session) return;
      update(session.key, { translate: !session.translate, notice: null });
      session.room?.setTranslate(!session.translate);
    },
    flip: () => {
      void session?.room?.flipCamera();
    },
  };
}
