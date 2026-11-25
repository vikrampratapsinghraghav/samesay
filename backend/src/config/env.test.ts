import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const SECRET = "s".repeat(32);
const supabase = { SUPABASE_URL: "https://abc.supabase.co", SUPABASE_SECRET_KEY: "k".repeat(40) };

describe("loadEnv", () => {
  it("applies defaults in development", () => {
    expect(loadEnv({})).toEqual({
      NODE_ENV: "development",
      PORT: 3000,
      LOG_LEVEL: "info",
      BODY_LIMIT_BYTES: 65536,
      READINESS_TIMEOUT_MS: 2000,
    });
  });

  it("treats empty strings as unset", () => {
    expect(loadEnv({ PORT: "", SESSION_SECRET: "" }).PORT).toBe(3000);
  });

  it("treats whitespace-only values as unset", () => {
    expect(() =>
      loadEnv({ NODE_ENV: "production", SESSION_SECRET: " ".repeat(40), ...supabase }),
    ).toThrow(/SESSION_SECRET/);
  });

  it("rejects an invalid port", () => {
    expect(() => loadEnv({ PORT: "abc" })).toThrow(/Invalid environment/);
  });

  it("requires SESSION_SECRET in production", () => {
    expect(() => loadEnv({ NODE_ENV: "production", ...supabase })).toThrow(/SESSION_SECRET/);
  });

  it("requires the database in production", () => {
    expect(() => loadEnv({ NODE_ENV: "production", SESSION_SECRET: SECRET })).toThrow(
      /SUPABASE_URL/,
    );
  });

  it("accepts a complete production config", () => {
    const env = loadEnv({ NODE_ENV: "production", SESSION_SECRET: SECRET, ...supabase });
    expect(env.SUPABASE_URL).toBe(supabase.SUPABASE_URL);
  });

  it("rejects a short SESSION_SECRET without echoing it", () => {
    const message = (() => {
      try {
        loadEnv({ SESSION_SECRET: "tooshort-value" });
        return "";
      } catch (err) {
        return (err as Error).message;
      }
    })();
    expect(message).toMatch(/SESSION_SECRET/);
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
});
