import type { Room } from "@livekit/rtc-node";
import { CAPTIONS_TOPIC, TRANSLATION_STATUS_TOPIC } from "@samesay/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CallPlan, Person } from "./call-plan.js";
import { interpretRoom, type RoomServices } from "./room.js";

// A stand-in for LiveKit's native media classes: sources record the frames played into them,
// and a track's audio stream yields the frames the test gives it.
const media = vi.hoisted(() => {
  const sources: { frames: unknown[] }[] = [];
  return { sources };
});

vi.mock("@livekit/rtc-node", () => ({
  RoomEvent: { Disconnected: "disconnected", TrackSubscribed: "trackSubscribed" },
  TrackKind: { KIND_AUDIO: 1, KIND_VIDEO: 2 },
  TrackSource: { SOURCE_CAMERA: 1, SOURCE_MICROPHONE: 2 },
  TrackPublishOptions: function TrackPublishOptions(this: object, options: object) {
    Object.assign(this, options);
  },
  AudioSource: class {
    frames: unknown[] = [];
    constructor() {
      media.sources.push(this);
    }
    captureFrame(frame: unknown) {
      this.frames.push(frame);
      return Promise.resolve();
    }
  },
  LocalAudioTrack: {
    createAudioTrack: (name: string, source: unknown) => ({ name, source }),
  },
  AudioFrame: class {
    constructor(readonly data: Int16Array) {}
  },
  AudioStream: class {
    constructor(private readonly track: FakeTrack) {}
    async *[Symbol.asyncIterator]() {
      for (const data of this.track.frames) yield { data };
      // An open microphone: the stream stays open until the call ends.
      if (this.track.open) await new Promise(() => undefined);
    }
  },
}));

interface FakeTrack {
  kind: number;
  frames: Int16Array[];
  open: boolean;
}

const VIKRAM: Person = { userId: "vikram", lang: "en", voice: "voice-v" };
const ANNA: Person = { userId: "anna", lang: "uz", voice: "voice-a" };
const PLAN: CallPlan = {
  people: new Map([
    ["vikram", VIKRAM],
    ["anna", ANNA],
  ]),
  limitSeconds: 60,
  listenerOf: (id) => (id === "vikram" ? ANNA : id === "anna" ? VIKRAM : undefined),
};

const mic = (open = true): FakeTrack => ({ kind: 1, frames: [], open });
const MIC = { source: 2 };
const CAMERA = { source: 1 };

function fakeRoom(already: { identity: string; track: FakeTrack }[] = []) {
  const handlers = new Map<string, ((...args: unknown[]) => void)[]>();
  const tracks: { name: string; source: unknown }[] = [];
  const data: { topic: string; payload: unknown }[] = [];
  const room = {
    localParticipant: {
      publishTrack: (track: { name: string; source: unknown }) => {
        tracks.push(track);
        return Promise.resolve();
      },
      publishData: (bytes: Uint8Array, options: { topic: string }) => {
        data.push({ topic: options.topic, payload: JSON.parse(new TextDecoder().decode(bytes)) });
        return Promise.resolve();
      },
    },
    remoteParticipants: new Map(
      already.map(({ identity, track }) => [
        identity,
        { identity, trackPublications: new Map([["mic", { ...MIC, track }]]) },
      ]),
    ),
    on: (event: string, handler: (...args: unknown[]) => void) => {
      handlers.set(event, [...(handlers.get(event) ?? []), handler]);
    },
  };
  const emit = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args);
  };
  const subscribe = (identity: string, track: FakeTrack, publication = MIC) => {
    emit("trackSubscribed", track, publication, { identity });
  };
  return { room: room as unknown as Room, tracks, data, emit, subscribe };
}

function fakeServices() {
  const listening: { language: string; onSentence: (text: string) => void }[] = [];
  const warnings: Record<string, unknown>[] = [];
  const services: RoomServices = {
    translate: ({ text }) => Promise.resolve(`uz:${text}`),
    async *speak() {
      await Promise.resolve();
      yield new Int16Array(960);
    },
    listen: (language, onSentence) => {
      listening.push({ language, onSentence });
      return { push: () => undefined, endSentence: () => undefined, close: () => undefined };
    },
    log: { warn: (fields) => warnings.push(fields) },
  };
  return { services, listening, warnings };
}

afterEach(() => {
  media.sources.length = 0;
  vi.useRealTimers();
});

describe("interpreting a call room", () => {
  it("publishes one translation track per listener", async () => {
    const { room, tracks } = fakeRoom();
    await interpretRoom(room, PLAN, fakeServices().services);
    expect(tracks.map((t) => t.name)).toEqual(["translation:vikram", "translation:anna"]);
  });

  it("a speaker's sentence is captioned for both and spoken on the listener's track", async () => {
    const { room, data, subscribe } = fakeRoom();
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    subscribe("vikram", mic());
    expect(listening.map((l) => l.language)).toEqual(["en"]);

    listening[0]?.onSentence("See you at 7");
    await vi.waitFor(() => {
      expect(media.sources[1]?.frames.length).toBe(2);
    });
    expect(data).toEqual([
      {
        topic: CAPTIONS_TOPIC,
        payload: {
          speaker: "vikram",
          original: "See you at 7",
          translated: "uz:See you at 7",
          lang: "uz",
        },
      },
    ]);
    expect(media.sources[0]?.frames).toEqual([]);
  });

  it("a second device of the same person isn't interpreted twice", async () => {
    const { room, subscribe } = fakeRoom();
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    subscribe("vikram", mic());
    subscribe("vikram:ipad", mic());
    subscribe("anna", mic());
    expect(listening.map((l) => l.language)).toEqual(["en", "uz"]);
  });

  it("once a microphone stream ends, that person can be picked up again (a reconnect)", async () => {
    const { room, subscribe } = fakeRoom();
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    subscribe("vikram", mic(false));
    await vi.waitFor(() => {
      subscribe("vikram", mic());
      expect(listening).toHaveLength(2);
    });
  });

  it("cameras, video and people outside the call are ignored", async () => {
    const { room, subscribe } = fakeRoom();
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    subscribe("vikram", mic(), CAMERA);
    subscribe("vikram", { ...mic(), kind: 2 });
    subscribe("eve", mic());
    expect(listening).toEqual([]);
  });

  it("microphones already in the room when the translator joins are picked up", async () => {
    const { room } = fakeRoom([{ identity: "anna", track: mic() }]);
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    expect(listening.map((l) => l.language)).toEqual(["uz"]);
  });

  it("when today's budget runs out, it says so and stops picking up speakers", async () => {
    vi.useFakeTimers();
    const { room, data, subscribe } = fakeRoom();
    const { services, listening } = fakeServices();
    await interpretRoom(room, PLAN, services);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(data).toEqual([
      { topic: TRANSLATION_STATUS_TOPIC, payload: { state: "limit-reached" } },
    ]);
    subscribe("vikram", mic());
    expect(listening).toEqual([]);
  });
});
