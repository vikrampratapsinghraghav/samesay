import { describe, expect, it } from "vitest";
import { readApiEnv } from "./env.ts";

describe("readApiEnv", () => {
  it("defaults to mock mode with nothing set", () => {
    expect(readApiEnv({})).toEqual({ baseUrl: undefined, mode: "mock" });
  });

  it("reads live mode and the backend URL", () => {
    const env = readApiEnv({ VITE_API_URL: "http://localhost:3000", VITE_API_MODE: "live" });
    expect(env).toEqual({ baseUrl: "http://localhost:3000", mode: "live" });
  });

  it("refuses live mode without a URL", () => {
    expect(() => readApiEnv({ VITE_API_MODE: "live" })).toThrow(/VITE_API_URL/);
  });

  it("calls the backend same-origin in dev, through the Vite proxy (no CORS)", () => {
    const env = readApiEnv({
      VITE_API_URL: "https://samesay-backend.vercel.app",
      VITE_API_MODE: "live",
      DEV: true,
    });
    expect(env).toEqual({ baseUrl: "", mode: "live" });
  });
});
