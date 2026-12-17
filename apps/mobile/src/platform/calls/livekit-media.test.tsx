import { render, screen } from "@testing-library/react-native";
import { createLiveKitMedia, dataEvent } from "./livekit-media.tsx";
import type { JoinOptions, RoomEvent } from "./call-media.ts";

type Listener = (...args: unknown[]) => void;

class MockPub {
  isSubscribed = false;
  isMuted = false;
  videoTrack = { restartTrack: jest.fn(() => Promise.resolve()) };
  constructor(
    readonly kind: string,
    readonly trackName: string,
    readonly source = kind === "video" ? "camera" : "microphone",
    readonly trackSid = `sid-${trackName}`,
  ) {}
  setSubscribed(on: boolean) {
    this.isSubscribed = on;
  }
}

class MockParticipant {
  trackPublications = new Map<string, MockPub>();
  setMicrophoneEnabled = jest.fn(() => Promise.resolve());
  setCameraEnabled = jest.fn((): Promise<void> => Promise.resolve());
  add(pub: MockPub) {
    this.trackPublications.set(pub.trackSid, pub);
    return pub;
  }
  getTrackPublication(source: string) {
    return [...this.trackPublications.values()].find((p) => p.source === source);
  }
}

const mockRooms: MockRoom[] = [];
class MockRoom {
  listeners = new Map<string, Listener[]>();
  remoteParticipants = new Map<string, MockParticipant>();
  localParticipant = new MockParticipant();
  connect = jest.fn((): Promise<void> => Promise.resolve());
  disconnect = jest.fn(() => Promise.resolve());
  constructor() {
    mockRooms.push(this);
  }
  on(event: string, listener: Listener) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }
  emit(event: string, ...args: unknown[]) {
    for (const listener of this.listeners.get(event) ?? []) listener(...args);
  }
}

jest.mock("livekit-client", () => ({
  Room: jest.fn(() => new MockRoom()),
  ConnectionState: {
    Connecting: "connecting",
    Connected: "connected",
    Reconnecting: "reconnecting",
    SignalReconnecting: "signalReconnecting",
    Disconnected: "disconnected",
  },
  RoomEvent: {
    ConnectionStateChanged: "connectionStateChanged",
    TrackPublished: "trackPublished",
    TrackUnpublished: "trackUnpublished",
    TrackSubscribed: "trackSubscribed",
    TrackUnsubscribed: "trackUnsubscribed",
    TrackMuted: "trackMuted",
    TrackUnmuted: "trackUnmuted",
    DataReceived: "dataReceived",
  },
  Track: { Kind: { Audio: "audio", Video: "video" }, Source: { Camera: "camera" } },
}));

const mockAudio = {
  startAudioSession: jest.fn(() => Promise.resolve()),
  stopAudioSession: jest.fn(() => Promise.resolve()),
  selectAudioOutput: jest.fn(() => Promise.resolve()),
};
jest.mock("@livekit/react-native", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    get AudioSession() {
      return mockAudio;
    },
    registerGlobals: jest.fn(),
    VideoTrack: () => <View testID="video-track" />,
  };
});

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

async function joinRoom(over: Partial<JoinOptions> = {}) {
  const events: RoomEvent[] = [];
  const media = createLiveKitMedia();
  const call = await media.join({
    url: "wss://lk",
    token: "t",
    me: "me",
    video: false,
    translate: true,
    onEvent: (event) => events.push(event),
    ...over,
  });
  const room = mockRooms.at(-1);
  if (!room) throw new Error("no room");
  return { media, call, room, events };
}

function them(room: MockRoom) {
  const person = new MockParticipant();
  room.remoteParticipants.set("them", person);
  return person;
}

describe("dataEvent", () => {
  it("reads captions and the translator's stop", () => {
    const caption = { speaker: "u1", original: "Salom", translated: "Hello", lang: "en" };
    expect(dataEvent(bytes(caption), "captions")).toEqual({ type: "caption", caption });
    expect(dataEvent(bytes({ state: "limit-reached" }), "translation-status")).toEqual({
      type: "translation-stopped",
    });
  });

  it("drops anything odd", () => {
    expect(dataEvent(new TextEncoder().encode("{"), "captions")).toBeNull();
    expect(dataEvent(bytes({ speaker: 1 }), "captions")).toBeNull();
    expect(dataEvent(bytes({ state: "fine" }), "translation-status")).toBeNull();
    expect(dataEvent(bytes({ state: "limit-reached" }), "other")).toBeNull();
  });
});

describe("createLiveKitMedia", () => {
  it("joins without auto-subscribing, then hears the translation once it's there", async () => {
    const { room, events } = await joinRoom();
    expect(room.connect).toHaveBeenCalledWith("wss://lk", "t", { autoSubscribe: false });
    expect(mockAudio.startAudioSession).toHaveBeenCalled();
    expect(room.localParticipant.setMicrophoneEnabled).toHaveBeenCalledWith(true);
    expect(events).toContainEqual({ type: "state", state: "connected" });
    const person = them(room);
    const mic = person.add(new MockPub("audio", "microphone"));
    room.emit("trackPublished");
    expect(mic.isSubscribed).toBe(true);
    const mine = person.add(new MockPub("audio", "translation:me", "microphone", "sid-t"));
    room.emit("trackPublished");
    expect(mine.isSubscribed).toBe(true);
    expect(mic.isSubscribed).toBe(false);
  });

  it("switches to their voice when translation is turned off or stops", async () => {
    const { call, room, events } = await joinRoom();
    const person = them(room);
    const mic = person.add(new MockPub("audio", "microphone"));
    person.add(new MockPub("audio", "translation:me", "microphone", "sid-t"));
    room.emit("trackPublished");
    call.setTranslate(false);
    expect(mic.isSubscribed).toBe(true);
    call.setTranslate(true);
    expect(mic.isSubscribed).toBe(false);
    room.emit(
      "dataReceived",
      bytes({ state: "limit-reached" }),
      undefined,
      0,
      "translation-status",
    );
    expect(mic.isSubscribed).toBe(true);
    expect(events).toContainEqual({ type: "translation-stopped" });
  });

  it("reports state, their camera and captions", async () => {
    const { call, room, events } = await joinRoom();
    room.emit("connectionStateChanged", "reconnecting");
    expect(events).toContainEqual({ type: "state", state: "reconnecting" });
    const camera = them(room).add(new MockPub("video", "camera"));
    room.emit("trackPublished");
    room.emit("trackSubscribed");
    expect(events).toContainEqual({ type: "remote-video", on: true });
    expect(call.video("remote")).toEqual({ id: "sid-camera" });
    camera.isMuted = true;
    room.emit("trackMuted");
    expect(events.at(-1)).toEqual({ type: "remote-video", on: false });
    expect(call.video("remote")).toBeNull();
    room.emit(
      "dataReceived",
      bytes({ speaker: "a", original: "b", translated: null, lang: "uz" }),
      undefined,
      0,
      "captions",
    );
    expect(events.at(-1)?.type).toBe("caption");
    room.emit("dataReceived", bytes({}), undefined, 0, "captions");
    expect(events.at(-1)?.type).toBe("caption");
  });

  it("starts the camera for video, flips it, and carries on as audio if it fails", async () => {
    const ok = await joinRoom({ video: true });
    const camera = ok.room.localParticipant.add(new MockPub("video", "camera"));
    expect(ok.room.localParticipant.setCameraEnabled).toHaveBeenCalledWith(true, {
      facingMode: "user",
    });
    expect(ok.call.video("local")).toEqual({ id: "sid-camera" });
    await ok.call.flipCamera();
    expect(camera.videoTrack.restartTrack).toHaveBeenCalledWith({ facingMode: "environment" });
    await ok.call.setCamera(false);
    expect(ok.room.localParticipant.setCameraEnabled).toHaveBeenLastCalledWith(false, {
      facingMode: "environment",
    });
    camera.isMuted = true;
    expect(ok.call.video("local")).toBeNull();

    const failure = { name: "NotAllowedError" };
    const media = createLiveKitMedia();
    const events: RoomEvent[] = [];
    const joining = media.join({
      url: "u",
      token: "t",
      me: "me",
      video: true,
      translate: false,
      onEvent: (e) => events.push(e),
    });
    const room = mockRooms.at(-1);
    room?.localParticipant.setCameraEnabled.mockRejectedValueOnce(failure);
    await joining;
    expect(events).toContainEqual({ type: "camera-failed", error: failure });
  });

  it("switches the speaker and mic, and does nothing after leaving", async () => {
    const { call, room } = await joinRoom();
    await call.setSpeaker(true);
    expect(mockAudio.selectAudioOutput).toHaveBeenCalledWith("force_speaker");
    await call.setSpeaker(false);
    expect(mockAudio.selectAudioOutput).toHaveBeenLastCalledWith("default");
    await call.setMic(false);
    expect(room.localParticipant.setMicrophoneEnabled).toHaveBeenLastCalledWith(false);
    await call.leave();
    await call.leave();
    expect(room.disconnect).toHaveBeenCalledTimes(1);
    expect(mockAudio.stopAudioSession).toHaveBeenCalled();
    await call.setMic(true);
    call.setTranslate(false);
    expect(room.localParticipant.setMicrophoneEnabled).toHaveBeenLastCalledWith(false);
  });

  it("leaves and rethrows when it can't connect", async () => {
    const media = createLiveKitMedia();
    const joining = media.join({
      url: "u",
      token: "t",
      me: "me",
      video: false,
      translate: true,
      onEvent: jest.fn(),
    });
    const room = mockRooms.at(-1);
    room?.connect.mockRejectedValueOnce(new Error("no"));
    await expect(joining).rejects.toThrow("no");
    expect(room?.disconnect).toHaveBeenCalled();
  });

  it("shows a video source", async () => {
    const { media, call, room } = await joinRoom({ video: true });
    room.localParticipant.add(new MockPub("video", "camera"));
    const source = call.video("local");
    if (!source) throw new Error("no video");
    await render(<media.Video source={source} label="Your video" />);
    expect(screen.getByLabelText("Your video")).toBeOnTheScreen();
    expect(screen.getByTestId("video-track")).toBeOnTheScreen();
  });
});
