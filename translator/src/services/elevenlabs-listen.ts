import { z } from "zod";
import { concat, toBase64 } from "../pcm.js";

export const LISTEN_SAMPLE_RATE = 16_000;
/** Audio is sent in ~100 ms pieces: small enough for live captions, few enough messages. */
const SEND_EVERY_SAMPLES = LISTEN_SAMPLE_RATE / 10;

/** The part of a WebSocket the listener uses (the `ws` package in production, a fake in tests). */
export interface ListenSocket {
  send(data: string): void;
  close(): void;
  on(event: "open" | "close", listener: () => void): this;
  on(event: "message", listener: (data: Buffer) => void): this;
  on(event: "error", listener: (err: Error) => void): this;
}

const messageSchema = z.object({ message_type: z.string(), text: z.string().optional() });

/** While the socket is down, keep about the last 3 seconds of audio (30 pieces of 100 ms). */
const MAX_OUTBOX = 30;
/** Wait between reconnects: 1 s, doubling, at most 10 s; back to 1 s once a socket opens. */
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 10_000;

/**
 * Live speech-to-text for one person with ElevenLabs Scribe. Audio streams in as they speak;
 * `endSentence()` asks for the sentence so far, which arrives through `onSentence`. The socket
 * opens on first use and reopens after a drop, backing off while ElevenLabs is unreachable.
 * Nothing it receives can throw: bad messages are reported through `onError`.
 */
export function createLiveListener({
  apiKey,
  language,
  onSentence,
  onError,
  open,
  now = () => Date.now(),
}: {
  apiKey: string;
  language: string;
  onSentence: (text: string) => void;
  onError: (err: Error) => void;
  open: (url: string, headers: Record<string, string>) => ListenSocket;
  now?: () => number;
}) {
  const url =
    "wss://api.elevenlabs.io/v1/speech-to-text/realtime?" +
    new URLSearchParams({
      model_id: "scribe_v2_realtime",
      language_code: language,
      audio_format: `pcm_${String(LISTEN_SAMPLE_RATE)}`,
      commit_strategy: "manual",
    }).toString();
  let socket: ListenSocket | undefined;
  let ready = false;
  let outbox: string[] = [];
  let pending: Int16Array[] = [];
  let pendingSamples = 0;
  let retryDelay = FIRST_RETRY_MS;
  let retryAt = 0;
  let closedByUs = false;

  function connect(): void {
    const s = open(url, { "xi-api-key": apiKey });
    socket = s;
    ready = false;
    s.on("open", () => {
      ready = true;
      retryDelay = FIRST_RETRY_MS;
      for (const m of outbox) s.send(m);
      outbox = [];
    });
    s.on("message", (data) => {
      let raw: unknown;
      try {
        raw = JSON.parse(data.toString());
      } catch {
        onError(new Error("Listening sent a message that isn't JSON"));
        return;
      }
      const parsed = messageSchema.safeParse(raw);
      if (!parsed.success) return;
      const { message_type: type, text } = parsed.data;
      if (type === "committed_transcript" && text?.trim()) onSentence(text.trim());
      else if (type.endsWith("error")) onError(new Error(`Listening failed: ${type}`));
    });
    s.on("error", onError);
    s.on("close", () => {
      if (socket !== s) return;
      socket = undefined;
      ready = false;
      if (closedByUs) return;
      retryAt = now() + retryDelay;
      retryDelay = Math.min(retryDelay * 2, MAX_RETRY_MS);
    });
  }

  function send(commit: boolean): void {
    const message = JSON.stringify({
      message_type: "input_audio_chunk",
      audio_base_64: toBase64(concat(pending)),
      sample_rate: LISTEN_SAMPLE_RATE,
      ...(commit ? { commit: true } : {}),
    });
    pending = [];
    pendingSamples = 0;
    if (!socket && now() >= retryAt) connect();
    if (ready && socket) {
      socket.send(message);
      return;
    }
    outbox.push(message);
    if (outbox.length > MAX_OUTBOX) outbox = outbox.slice(-MAX_OUTBOX);
  }

  return {
    push(samples: Int16Array): void {
      pending.push(samples);
      pendingSamples += samples.length;
      if (pendingSamples >= SEND_EVERY_SAMPLES) send(false);
    },
    endSentence(): void {
      send(true);
    },
    close(): void {
      closedByUs = true;
      socket?.close();
      socket = undefined;
    },
  };
}
