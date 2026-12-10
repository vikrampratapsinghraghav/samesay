import { readEnv } from "./env.ts";

const LIVE = {
  EXPO_PUBLIC_API_URL: "https://samesay-backend.vercel.app",
  EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

describe("readEnv", () => {
  it("is mock with nothing set", () => {
    expect(readEnv({}).mode).toBe("mock");
  });

  it("is live with every live setting", () => {
    expect(readEnv(LIVE)).toMatchObject({
      mode: "live",
      apiUrl: LIVE.EXPO_PUBLIC_API_URL,
    });
  });

  it("can be forced to mock", () => {
    expect(readEnv({ ...LIVE, EXPO_PUBLIC_API_MODE: "mock" }).mode).toBe("mock");
  });

  it("names every missing var", () => {
    expect(() => readEnv({ EXPO_PUBLIC_API_URL: LIVE.EXPO_PUBLIC_API_URL })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it("refuses plain http", () => {
    expect(() => readEnv({ ...LIVE, EXPO_PUBLIC_API_URL: "http://localhost:3000" })).toThrow(
      /EXPO_PUBLIC_API_URL/,
    );
  });
});
