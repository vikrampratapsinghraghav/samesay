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

/**
 * Live speech-to-text for one person with ElevenLabs Scribe. Audio streams in as they speak;
 * `endSentence()` asks for the sentence so far, which arrives through `onSentence`. The socket
 * opens on first use and reopens after a drop.
 */
export function createLiveListener({
  apiKey,
  language,
  onSentence,
  onError,
  open,
}: {
  apiKey: string;
  language: string;
  onSentence: (text: string) => void;
  onError: (err: Error) => void;
  open: (url: string, headers: Record<string, string>) => ListenSocket;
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

  function connect(): void {
    const s = open(url, { "xi-api-key": apiKey });
    socket = s;
    ready = false;
    s.on("open", () => {
      ready = true;
      for (const m of outbox) s.send(m);
      outbox = [];
    });
    s.on("message", (data) => {
      const parsed = messageSchema.safeParse(JSON.parse(data.toString()));
      if (!parsed.success) return;
      const { message_type: type, text } = parsed.data;
      if (type === "committed_transcript" && text?.trim()) onSentence(text.trim());
      else if (type.endsWith("error")) onError(new Error(`Listening failed: ${type}`));
    });
    s.on("error", onError);
    s.on("close", () => {
      if (socket === s) socket = undefined;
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
    if (!socket) connect();
    if (ready) socket?.send(message);
    else outbox.push(message);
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
      socket?.close();
      socket = undefined;
    },
  };
}
