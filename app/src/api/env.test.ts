import { describe, expect, it } from "vitest";
import { readApiEnv } from "./env.ts";

describe("readApiEnv", () => {
  it("defaults to mock mode with nothing set", () => {
    expect(readApiEnv({})).toEqual({ baseUrl: undefined, mode: "mock", liveOverrides: new Set() });
  });

  it("reads live mode and planned endpoints to call for real", () => {
    const env = readApiEnv({
      VITE_API_URL: "http://localhost:3000",
      VITE_API_MODE: "live",
      VITE_API_LIVE: "getMe, updateMe",
    });
    expect(env.mode).toBe("live");
    expect([...env.liveOverrides]).toEqual(["getMe", "updateMe"]);
  });

  it("refuses live mode without a URL", () => {
    expect(() => readApiEnv({ VITE_API_MODE: "live" })).toThrow(/VITE_API_URL/);
  });
});
