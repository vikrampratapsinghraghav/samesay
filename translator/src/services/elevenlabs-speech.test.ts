import { describe, expect, it } from "vitest";
import { createElevenLabsSpeech } from "./elevenlabs-speech.js";

function stream(chunks: number[][]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(Uint8Array.from(c));
      controller.close();
    },
  });
}

describe("ElevenLabs speech", () => {
  it("streams PCM samples for the text in the given voice", async () => {
    const seen: { url: string; init: RequestInit | undefined }[] = [];
    const speak = createElevenLabsSpeech({
      apiKey: "your-api-key",
      fetch: (url, init) => {
        seen.push({ url: url instanceof Request ? url.url : url.toString(), init });
        return Promise.resolve(new Response(stream([[1, 0, 2], [0]])));
      },
    });
    const out: number[] = [];
    for await (const chunk of speak("Salom", "voice-v")) out.push(...chunk);
    expect(out).toEqual([1, 2]);
    expect(seen[0]?.url).toBe(
      "https://api.elevenlabs.io/v1/text-to-speech/voice-v/stream?output_format=pcm_24000",
    );
    const body = seen[0]?.init?.body;
    expect(JSON.parse(typeof body === "string" ? body : "{}")).toEqual({
      text: "Salom",
      model_id: "eleven_v4_turbo",
    });
  });

  it("a failed request is an error", async () => {
    const speak = createElevenLabsSpeech({
      apiKey: "your-api-key",
      fetch: () => Promise.resolve(new Response("nope", { status: 401 })),
    });
    const run = async () => {
      const out: Int16Array[] = [];
      for await (const chunk of speak("x", "v")) out.push(chunk);
      return out;
    };
    await expect(run()).rejects.toThrow(/401/);
  });
});
