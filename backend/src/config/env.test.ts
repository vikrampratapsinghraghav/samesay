import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const SECRET = "s".repeat(32);
const supabase = { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_SECRET_KEY: "k".repeat(40) };
const livekit = {
  LIVEKIT_URL: "wss://samesay.livekit.cloud",
  LIVEKIT_API_KEY: "APIabc123",
  LIVEKIT_API_SECRET: "l".repeat(40),
};
const prod = {
  NODE_ENV: "production",
  SWEEP_SECRET: SECRET,
  ...supabase,
  ...livekit,
};

describe("loadEnv", () => {
  it("applies defaults in development", () => {
    expect(loadEnv({})).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
      BODY_LIMIT_BYTES: 65536,
      READINESS_TIMEOUT_MS: 2000,
      ALLOWED_ORIGINS: [],
      ADMIN_USER_IDS: [],
    });
  });

  it("reads admin user ids as a list of uuids", () => {
    const id = "a4000000-0000-4000-8000-000000000001";
    expect(loadEnv({ ADMIN_USER_IDS: ` ${id} ,` }).ADMIN_USER_IDS).toEqual([id]);
    expect(() => loadEnv({ ADMIN_USER_IDS: "vikram" })).toThrow(/ADMIN_USER_IDS/);
  });

  it("treats empty strings as unset", () => {
    expect(loadEnv({ PORT: "", SWEEP_SECRET: "" }).PORT).toBe(3000);
  });

  it("treats whitespace-only values as unset", () => {
    expect(() => loadEnv({ ...prod, SWEEP_SECRET: " ".repeat(40) })).toThrow(/SWEEP_SECRET/);
  });

  it("rejects an invalid port", () => {
    expect(() => loadEnv({ PORT: "abc" })).toThrow(/Invalid environment/);
  });

  it("requires the database in production", () => {
    expect(() => loadEnv({ NODE_ENV: "production", SWEEP_SECRET: SECRET })).toThrow(/SUPABASE_URL/);
  });

  it("accepts a complete production config", () => {
    const env = loadEnv(prod);
    expect(env.SUPABASE_URL).toBe(supabase.SUPABASE_URL);
    expect(env.LIVEKIT_URL).toBe(livekit.LIVEKIT_URL);
  });

  it("requires LiveKit and the sweep secret in production", () => {
    expect(() => loadEnv({ ...prod, LIVEKIT_API_SECRET: "" })).toThrow(/LIVEKIT_API_SECRET/);
    expect(() => loadEnv({ ...prod, SWEEP_SECRET: "" })).toThrow(/SWEEP_SECRET/);
  });

  it("requires the three LiveKit settings together", () => {
    expect(() => loadEnv({ LIVEKIT_URL: livekit.LIVEKIT_URL })).toThrow(/LIVEKIT_API_KEY/);
    expect(() => loadEnv({ LIVEKIT_API_KEY: livekit.LIVEKIT_API_KEY })).toThrow(/LIVEKIT_URL/);
  });

  it("only accepts a secure (wss) LiveKit URL", () => {
    expect(() => loadEnv({ ...livekit, LIVEKIT_URL: "ws://samesay.livekit.cloud" })).toThrow(
      /LIVEKIT_URL/,
    );
  });

  it("rejects a short secret without echoing it", () => {
    const message = (() => {
      try {
        loadEnv({ SWEEP_SECRET: "tooshort-value" });
        return "";
      } catch (err) {
        return (err as Error).message;
      }
    })();
    expect(message).toMatch(/SWEEP_SECRET/);
    expect(message).not.toContain("tooshort-value");
  });

  it("requires the Supabase URL and key together", () => {
    expect(() => loadEnv({ SUPABASE_URL: supabase.SUPABASE_URL })).toThrow(/SUPABASE_SECRET_KEY/);
    expect(() => loadEnv({ SUPABASE_SECRET_KEY: supabase.SUPABASE_SECRET_KEY })).toThrow(
      /SUPABASE_URL/,
    );
  });

  it("rejects a non-https Supabase URL", () => {
    expect(() => loadEnv({ ...supabase, SUPABASE_URL: "http://abc.supabase.co" })).toThrow(
      /SUPABASE_URL/,
    );
  });

  it("Apple push settings go together, and escaped newlines in the key become real ones", () => {
    const apns = {
      APNS_KEY: "-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----", // forge-ignore: fake fixture, not a key
      APNS_KEY_ID: "KEY1234567",
      APNS_TEAM_ID: "6SS66MSQXJ",
      APNS_TOPIC: "com.samesay.app.voip",
    };
    expect(loadEnv(apns).APNS_KEY).toBe(
      "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----", // forge-ignore: fake fixture, not a key
    );
    expect(() => loadEnv({ APNS_KEY_ID: "KEY1234567" })).toThrow(/APNS_KEY/);
  });

  it("FCM settings go together", () => {
    expect(() => loadEnv({ FCM_PROJECT_ID: "samesay" })).toThrow(/FCM_CLIENT_EMAIL/);
  });

  it("reads allowed browser origins as a list and rejects insecure ones", () => {
    expect(
      loadEnv({ ALLOWED_ORIGINS: "https://app.samesay.example, capacitor://localhost" })
        .ALLOWED_ORIGINS,
    ).toEqual(["https://app.samesay.example", "capacitor://localhost"]);
    expect(loadEnv({}).ALLOWED_ORIGINS).toEqual([]);
    expect(() => loadEnv({ ALLOWED_ORIGINS: "http://evil.example" })).toThrow(/ALLOWED_ORIGINS/);
    expect(() => loadEnv({ ALLOWED_ORIGINS: "https://a.example/path" })).toThrow(/ALLOWED_ORIGINS/);
  });

  it("allows http://localhost origins only outside production", () => {
    expect(loadEnv({ ALLOWED_ORIGINS: "http://localhost:5173" }).ALLOWED_ORIGINS).toEqual([
      "http://localhost:5173",
    ]);
    expect(() => loadEnv({ ...prod, ALLOWED_ORIGINS: "http://localhost:5173" })).toThrow(
      /ALLOWED_ORIGINS/,
    );
  });
});
