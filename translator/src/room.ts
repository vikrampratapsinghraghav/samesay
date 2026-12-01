import {
  AudioFrame,
  AudioSource,
  AudioStream,
  LocalAudioTrack,
  RoomEvent,
  TrackKind,
  TrackPublishOptions,
  TrackSource,
  type RemoteParticipant,
  type RemoteTrackPublication,
  type Room,
  type Track,
} from "@livekit/rtc-node";
import { userIdOf, type CallPlan, type Person } from "./call-plan.js";
import { createInterpreter, type Caption, type InterpreterDeps } from "./interpreter.js";
import { splitFrames } from "./pcm.js";
import { LISTEN_SAMPLE_RATE } from "./services/elevenlabs-listen.js";
import { SPEECH_SAMPLE_RATE } from "./services/elevenlabs-speech.js";
import { createUtteranceDetector } from "./utterance-detector.js";

/** Apps subscribe to `translation:<their user id>` and the "captions" data topic. */
export const translationTrackName = (listenerId: string): string => `translation:${listenerId}`;
export const CAPTIONS_TOPIC = "captions";
/** `{ "state": "limit-reached" }` when today's translation budget for this call is used up. */
export const STATUS_TOPIC = "translation-status";

export interface RoomServices {
  translate: InterpreterDeps["translate"];
  speak: InterpreterDeps["speak"];
  /** Live speech-to-text for one speaker. */
  listen(
    language: string,
    onSentence: (text: string) => void,
  ): { push(samples: Int16Array): void; endSentence(): void; close(): void };
  log: { warn(fields: Record<string, unknown>, msg: string): void };
}

/**
 * Interprets the two people in a call for each other until the room closes: one translation
 * track per listener, one listener pipeline per speaker microphone, captions to everyone.
 */
export async function interpretRoom(room: Room, plan: CallPlan, services: RoomServices) {
  const local = room.localParticipant;
  if (!local) throw new Error("Not connected to the call room");

  const outputs = new Map<string, AudioSource>();
  for (const person of plan.people.values()) {
    const source = new AudioSource(SPEECH_SAMPLE_RATE, 1);
    const track = LocalAudioTrack.createAudioTrack(translationTrackName(person.userId), source);
    await local.publishTrack(
      track,
      new TrackPublishOptions({ source: TrackSource.SOURCE_MICROPHONE }),
    );
    outputs.set(person.userId, source);
  }

  const caption = async (c: Caption) => {
    await local.publishData(new TextEncoder().encode(JSON.stringify(c)), {
      reliable: true,
      topic: CAPTIONS_TOPIC,
    });
  };

  // When the budget runs out, interpreting stops; the call itself carries on untranslated.
  const budget = new AbortController();
  const timer = setTimeout(() => {
    budget.abort();
    void local
      .publishData(new TextEncoder().encode(JSON.stringify({ state: "limit-reached" })), {
        reliable: true,
        topic: STATUS_TOPIC,
      })
      .catch(() => undefined);
  }, plan.limitSeconds * 1000);
  room.on(RoomEvent.Disconnected, () => {
    clearTimeout(timer);
  });

  // One pipeline per person: a second device of the same person isn't interpreted twice
  // (each pipeline costs a speech-to-text stream and paid translations).
  const listening = new Set<string>();
  const onTrack = (
    track: Track,
    publication: RemoteTrackPublication,
    participant: RemoteParticipant,
  ) => {
    if (
      track.kind !== TrackKind.KIND_AUDIO ||
      publication.source !== TrackSource.SOURCE_MICROPHONE
    ) {
      return;
    }
    const speaker = plan.people.get(userIdOf(participant.identity));
    const listener = speaker && plan.listenerOf(speaker.userId);
    const output = listener && outputs.get(listener.userId);
    if (!speaker || !listener || !output || budget.signal.aborted) return;
    if (listening.has(speaker.userId)) return;
    listening.add(speaker.userId);
    void interpretSpeaker({
      track,
      speaker,
      listener,
      output,
      caption,
      services,
      signal: budget.signal,
    }).finally(() => listening.delete(speaker.userId));
  };

  room.on(RoomEvent.TrackSubscribed, onTrack);
  // Tracks that were already there when the translator joined.
  for (const participant of room.remoteParticipants.values()) {
    for (const publication of participant.trackPublications.values()) {
      if (publication.track) onTrack(publication.track, publication, participant);
    }
  }
}

async function interpretSpeaker({
  track,
  speaker,
  listener,
  output,
  caption,
  services,
  signal,
}: {
  track: Track;
  speaker: Person;
  listener: Person;
  output: AudioSource;
  caption: (c: Caption) => Promise<void>;
  services: RoomServices;
  signal: AbortSignal;
}) {
  const interpreter = createInterpreter({
    speaker,
    listener,
    translate: services.translate,
    speak: services.speak,
    play: async (chunk) => {
      for (const frame of splitFrames(chunk, SPEECH_SAMPLE_RATE)) {
        await output.captureFrame(new AudioFrame(frame, SPEECH_SAMPLE_RATE, 1, frame.length));
      }
    },
    caption,
    onError: (err) => {
      services.log.warn(
        { speaker: speaker.userId, error: err.message },
        "sentence not interpreted",
      );
    },
  });
  const stt = services.listen(speaker.lang, (text) => void interpreter.say(text));
  const detector = createUtteranceDetector({ sampleRate: LISTEN_SAMPLE_RATE });
  try {
    const stream = new AudioStream(track, { sampleRate: LISTEN_SAMPLE_RATE, numChannels: 1 });
    for await (const frame of stream) {
      if (signal.aborted) break;
      stt.push(frame.data);
      if (detector.push(frame.data) === "end") stt.endSentence();
    }
  } finally {
    stt.close();
  }
}
