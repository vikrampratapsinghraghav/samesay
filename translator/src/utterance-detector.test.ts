import { describe, expect, it } from "vitest";
import { createUtteranceDetector } from "./utterance-detector.js";

const RATE = 16_000;
const FRAME_MS = 10;
const frame = (amplitude: number) =>
  Int16Array.from({ length: (RATE * FRAME_MS) / 1000 }, (_, i) => (i % 2 ? amplitude : -amplitude));
const speech = frame(4000);
const silence = frame(20);

function feed(detector: ReturnType<typeof createUtteranceDetector>, f: Int16Array, ms: number) {
  const out: string[] = [];
  for (let t = 0; t < ms; t += FRAME_MS) out.push(detector.push(f));
  return out.filter((e) => e !== "none");
}

describe("utterance detector", () => {
  it("silence alone is never an utterance", () => {
    expect(feed(createUtteranceDetector({ sampleRate: RATE }), silence, 3000)).toEqual([]);
  });

  it("speech then 700 ms of quiet ends the sentence once", () => {
    const d = createUtteranceDetector({ sampleRate: RATE });
    expect(feed(d, speech, 1200)).toEqual(["speaking"]);
    expect(feed(d, silence, 690)).toEqual([]);
    expect(feed(d, silence, 400)).toEqual(["end"]);
  });

  it("a short pause inside a sentence doesn't end it", () => {
    const d = createUtteranceDetector({ sampleRate: RATE });
    feed(d, speech, 800);
    expect(feed(d, silence, 300)).toEqual([]);
    expect(feed(d, speech, 800)).toEqual([]);
    expect(feed(d, silence, 800)).toEqual(["end"]);
  });

  it("a click or cough shorter than 200 ms isn't speech", () => {
    const d = createUtteranceDetector({ sampleRate: RATE });
    expect(feed(d, speech, 100)).toEqual([]);
    expect(feed(d, silence, 1000)).toEqual([]);
  });

  it("a very long monologue is cut every 15 seconds so captions keep up", () => {
    const d = createUtteranceDetector({ sampleRate: RATE });
    const events = feed(d, speech, 31_000);
    expect(events.filter((e) => e === "end")).toHaveLength(2);
  });
});
