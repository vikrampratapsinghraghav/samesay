import { describe, expect, it } from "vitest";
import { createFakeRecorder, isMicDenied } from "./recorder.ts";

describe("recorder", () => {
  it("knows a refused microphone from other failures", () => {
    expect(isMicDenied(new DOMException("no", "NotAllowedError"))).toBe(true);
    expect(isMicDenied(new DOMException("no", "SecurityError"))).toBe(true);
    expect(isMicDenied(new Error("boom"))).toBe(false);
  });

  it("the fake records a small audio file, or refuses when told to", async () => {
    const ok = createFakeRecorder();
    const session = await ok.start();
    const audio = await session.stop();
    expect(audio.type).toBe("audio/webm");
    expect(audio.size).toBeGreaterThan(1024);
    await expect(createFakeRecorder({ denied: true }).start()).rejects.toSatisfy(isMicDenied);
  });
});
