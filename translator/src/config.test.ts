import { describe, expect, it } from "vitest";
import { loadEnv } from "./config.js";

const OK = {
  ELEVENLABS_API_KEY: "e".repeat(32),
  ANTHROPIC_API_KEY: "a".repeat(32),
  LIVEKIT_URL: "wss://samesay.livekit.cloud",
  LIVEKIT_API_KEY: "APIkey",
  LIVEKIT_API_SECRET: "s".repeat(32),
};

describe("translator settings", () => {
  it("accepts a complete set", () => {
    expect(loadEnv(OK).LIVEKIT_URL).toBe(OK.LIVEKIT_URL);
  });

  it("names what's missing without printing secret values", () => {
    const message = (() => {
      try {
        loadEnv({ ...OK, ELEVENLABS_API_KEY: "short-secret" });
        return "";
      } catch (err) {
        return (err as Error).message;
      }
    })();
    expect(message).toMatch(/ELEVENLABS_API_KEY/);
    expect(message).not.toContain("short-secret");
  });

  it("a blank value counts as missing", () => {
    expect(() => loadEnv({ ...OK, ANTHROPIC_API_KEY: "   " })).toThrow(/ANTHROPIC_API_KEY/);
  });
});
