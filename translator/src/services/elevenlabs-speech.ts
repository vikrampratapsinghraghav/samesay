import { createSampleReader } from "../pcm.js";

/** Raw 16-bit mono PCM at this rate: playable chunk by chunk, no decoding. */
export const SPEECH_SAMPLE_RATE = 24_000;
const MODEL = "eleven_v4_turbo";

/**
 * Speaks text in a voice with ElevenLabs, streaming PCM as it's generated so the listener hears
 * the start of a sentence within a few hundred milliseconds.
 */
export function createElevenLabsSpeech({
  apiKey,
  fetch = globalThis.fetch,
}: {
  apiKey: string;
  fetch?: typeof globalThis.fetch;
}) {
  return async function* speak(text: string, voice: string): AsyncIterable<Int16Array> {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/stream?output_format=pcm_${String(SPEECH_SAMPLE_RATE)}`,
      {
        method: "POST",
        headers: { "xi-api-key": apiKey, "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: MODEL }),
        signal: AbortSignal.timeout(60_000),
      },
    );
    if (!res.ok || !res.body) throw new Error(`Voice failed (${String(res.status)})`);
    const read = createSampleReader();
    const body: ReadableStream<Uint8Array> = res.body;
    const reader = body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const samples = read(value);
      if (samples.length) yield samples;
    }
  };
}
