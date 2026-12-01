import { describe, expect, it } from "vitest";
import { concat, createSampleReader, splitFrames, toBase64 } from "./pcm.js";

describe("PCM helpers", () => {
  it("encodes samples as little-endian base64", () => {
    expect(toBase64(Int16Array.from([1, -1]))).toBe(
      Buffer.from([1, 0, 255, 255]).toString("base64"),
    );
  });

  it("keeps a sample split across two network chunks", () => {
    const read = createSampleReader();
    expect([...read(Uint8Array.from([1, 0, 2]))]).toEqual([1]);
    expect([...read(Uint8Array.from([0, 255, 255]))]).toEqual([2, -1]);
  });

  it("joins and splits into 20 ms frames", () => {
    const joined = concat([Int16Array.from([1, 2]), Int16Array.from([3])]);
    expect([...joined]).toEqual([1, 2, 3]);
    const frames = splitFrames(new Int16Array(1000), 24_000);
    expect(frames.map((f) => f.length)).toEqual([480, 480, 40]);
  });
});
