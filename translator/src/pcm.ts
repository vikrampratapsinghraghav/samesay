/** 16-bit little-endian PCM helpers. */

export function toBase64(samples: Int16Array): string {
  return Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength).toString("base64");
}

/** Joins chunks into one buffer. */
export function concat(chunks: readonly Int16Array[]): Int16Array {
  const out = new Int16Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/**
 * Turns a byte stream into samples. Network chunks can split a sample in half, so a leftover
 * byte is kept for the next chunk.
 */
export function createSampleReader() {
  let carry: number | null = null;
  return (bytes: Uint8Array): Int16Array => {
    const all = carry === null ? bytes : Uint8Array.of(carry, ...bytes);
    const even = all.length - (all.length % 2);
    carry = even < all.length ? (all[even] ?? null) : null;
    const view = new DataView(all.buffer, all.byteOffset, even);
    return Int16Array.from({ length: even / 2 }, (_, i) => view.getInt16(i * 2, true));
  };
}

/** Splits samples into frames of `frameMs`, the size LiveKit audio sources expect. */
export function splitFrames(samples: Int16Array, sampleRate: number, frameMs = 20): Int16Array[] {
  const size = Math.round((sampleRate * frameMs) / 1000);
  const frames: Int16Array[] = [];
  for (let at = 0; at < samples.length; at += size) frames.push(samples.subarray(at, at + size));
  return frames;
}
