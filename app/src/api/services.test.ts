import { describe, expect, it } from "vitest";
import { createServices } from "./services.ts";

const LIVE = {
  VITE_API_URL: "https://samesay-backend.vercel.app",
  VITE_API_MODE: "live",
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

describe("createServices", () => {
  it("uses mock services when nothing is set", () => {
    expect(createServices({}).mode).toBe("mock");
  });

  it("stays live in dev, where the backend is reached same-origin through the proxy", () => {
    expect(createServices({ ...LIVE, DEV: true }).mode).toBe("live");
  });
});
