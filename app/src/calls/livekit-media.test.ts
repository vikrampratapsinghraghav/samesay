import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomEvent } from "./call-media.ts";

/** A stand-in for livekit-client's Room: records calls, lets the test fire room events. */
class FakeLkRoom {
  static last: FakeLkRoom | undefined;
  /** When set, turning the mic on fails with it (a refused permission). */
  static micError: Error | undefined;
  /** When set, turning the camera on fails with it. */
  static cameraError: Error | undefined;
  handlers = new Map<string, ((...args: unknown[]) => void)[]>();
  canPlaybackAudio = true;
  connect = vi.fn(() => Promise.resolve());
  disconnect = vi.fn(() => Promise.resolve());
  startAudio = vi.fn(() => Promise.resolve());
  camera = {
    videoTrack: { restartTrack: vi.fn(() => Promise.resolve()), attach: vi.fn(), detach: vi.fn() },
  };
  localParticipant = {
    setMicrophoneEnabled: vi.fn(() =>
      FakeLkRoom.micError ? Promise.reject(FakeLkRoom.micError) : Promise.resolve(),
    ),
    setCameraEnabled: vi.fn(() =>
      FakeLkRoom.cameraError ? Promise.reject(FakeLkRoom.cameraError) : Promise.resolve(),
    ),
    getTrackPublication: vi.fn(() => this.camera),
  };
  constructor() {
    FakeLkRoom.last = this;
  }
  on(event: string, handler: (...args: unknown[]) => void) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }
  fire(event: string, ...args: unknown[]) {
    for (const handler of this.handlers.get(event) ?? []) handler(...args);
  }
}

vi.mock("livekit-client", () => ({
  Room: FakeLkRoom,
  RoomEvent: {
    ConnectionStateChanged: "connectionStateChanged",
    TrackSubscribed: "trackSubscribed",
    TrackUnsubscribed: "trackUnsubscribed",
    TrackMuted: "trackMuted",
    TrackUnmuted: "trackUnmuted",
    AudioPlaybackStatusChanged: "audioPlaybackChanged",
  },
  ConnectionState: {
    Disconnected: "disconnected",
    Connecting: "connecting",
    Connected: "connected",
    Reconnecting: "reconnecting",
    SignalReconnecting: "signalReconnecting",
  },
  Track: { Kind: { Audio: "audio", Video: "video" }, Source: { Camera: "camera" } },
}));

const { createLiveKitMedia } = await import("./livekit-media.ts");

function remoteTrack(kind: "audio" | "video") {
  const element = document.createElement(kind);
  return {
    kind,
    sid: `${kind}-1`,
    attach: vi.fn(() => element),
    detach: vi.fn(() => [element]),
    element,
  };
}

async function joined(video = true) {
  const events: RoomEvent[] = [];
  const room = await createLiveKitMedia().join({
    url: "wss://lk",
    token: "tok",
    video,
    onEvent: (e) => events.push(e),
  });
  const lk = FakeLkRoom.last;
  if (!lk) throw new Error("no room");
  return { room, lk, events };
}

beforeEach(() => {
  FakeLkRoom.last = undefined;
  FakeLkRoom.micError = undefined;
  FakeLkRoom.cameraError = undefined;
});
afterEach(() => {
  document.body.replaceChildren();
});

describe("createLiveKitMedia", () => {
  it("connects, turns the mic on, and the camera only for video calls", async () => {
    const { lk } = await joined(true);
    expect(lk.connect).toHaveBeenCalledWith("wss://lk", "tok");
    expect(lk.localParticipant.setMicrophoneEnabled).toHaveBeenCalledWith(true);
    expect(lk.localParticipant.setCameraEnabled).toHaveBeenCalledWith(true, { facingMode: "user" });

    const voice = await joined(false);
    expect(voice.lk.localParticipant.setCameraEnabled).not.toHaveBeenCalled();
  });

  it("reports the connection state in the screen's words", async () => {
    const { lk, events } = await joined();
    lk.fire("connectionStateChanged", "signalReconnecting");
    lk.fire("connectionStateChanged", "connected");
    lk.fire("connectionStateChanged", "disconnected");
    expect(events.filter((e) => e.type === "state")).toEqual([
      { type: "state", state: "connected" },
      { type: "state", state: "reconnecting" },
      { type: "state", state: "connected" },
      { type: "state", state: "ended" },
    ]);
  });

  it("plays their audio by itself and removes it when it stops", async () => {
    const { lk } = await joined();
    const audio = remoteTrack("audio");
    lk.fire("trackSubscribed", audio);
    expect(document.body.contains(audio.element)).toBe(true);
    lk.fire("trackUnsubscribed", audio);
    expect(document.body.contains(audio.element)).toBe(false);
  });

  it("shows their video in the element the screen gives, even if it came first", async () => {
    const { room, lk, events } = await joined();
    const video = remoteTrack("video");
    lk.fire("trackSubscribed", video);
    expect(events.at(-1)).toEqual({ type: "remote-video", on: true });

    const element = document.createElement("video");
    const undo = room.showVideo("remote", element);
    expect(video.attach).toHaveBeenCalledWith(element);

    lk.fire("trackMuted", video);
    expect(events.at(-1)).toEqual({ type: "remote-video", on: false });
    lk.fire("trackUnmuted", video);
    expect(events.at(-1)).toEqual({ type: "remote-video", on: true });

    undo();
    expect(video.detach).toHaveBeenCalledWith(element);
    lk.fire("trackUnsubscribed", video);
    expect(events.at(-1)).toEqual({ type: "remote-video", on: false });
  });

  it("shows your own camera", async () => {
    const { room, lk } = await joined();
    const element = document.createElement("video");
    room.showVideo("local", element);
    expect(lk.camera.videoTrack.attach).toHaveBeenCalledWith(element);
  });

  it("says when the browser blocks their audio, and starts it on a tap", async () => {
    const { room, lk, events } = await joined();
    lk.canPlaybackAudio = false;
    lk.fire("audioPlaybackChanged");
    expect(events.at(-1)).toEqual({ type: "audio-blocked", blocked: true });
    await room.startAudio();
    expect(lk.startAudio).toHaveBeenCalled();
  });

  it("mutes, turns the camera off, flips it and leaves", async () => {
    const { room, lk } = await joined();
    await room.setMic(false);
    await room.setCamera(false);
    await room.flipCamera();
    await room.flipCamera();
    await room.leave();
    expect(lk.localParticipant.setMicrophoneEnabled).toHaveBeenLastCalledWith(false);
    expect(lk.localParticipant.setCameraEnabled).toHaveBeenLastCalledWith(false, {
      facingMode: "user",
    });
    expect(lk.camera.videoTrack.restartTrack.mock.calls).toEqual([
      [{ facingMode: "environment" }],
      [{ facingMode: "user" }],
    ]);
    expect(lk.disconnect).toHaveBeenCalled();
  });

  it("leaves the room if the mic is refused while joining", async () => {
    const refusal = new DOMException("no", "NotAllowedError");
    FakeLkRoom.micError = refusal;
    const join = createLiveKitMedia().join({
      url: "wss://lk",
      token: "tok",
      video: false,
      onEvent: () => undefined,
    });
    await expect(join).rejects.toBe(refusal);
    expect(FakeLkRoom.last?.disconnect).toHaveBeenCalled();
  });

  it("their camera being off when you join shows no video", async () => {
    const { lk, events } = await joined();
    lk.fire("trackSubscribed", { ...remoteTrack("video"), isMuted: true });
    expect(events.at(-1)).toEqual({ type: "remote-video", on: false });
  });

  it("carries on as audio when the camera won't start", async () => {
    const refusal = new DOMException("no", "NotAllowedError");
    FakeLkRoom.cameraError = refusal;
    const { lk, events } = await joined(true);
    expect(events.at(-1)).toEqual({ type: "camera-failed", error: refusal });
    expect(lk.disconnect).not.toHaveBeenCalled();
  });
});
