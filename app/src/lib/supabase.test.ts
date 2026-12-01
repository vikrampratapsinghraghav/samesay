import { describe, expect, it } from "vitest";
import { createSupabaseClient, readSupabaseEnv } from "./supabase.ts";

const VALID = {
  VITE_SUPABASE_URL: "https://example.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

describe("readSupabaseEnv", () => {
  it("returns the settings when both vars are set", () => {
    expect(readSupabaseEnv(VALID)).toEqual(VALID);
  });

  it("names every missing var", () => {
    expect(() => readSupabaseEnv({})).toThrow(/VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it("rejects a URL that is not a URL", () => {
    expect(() => readSupabaseEnv({ ...VALID, VITE_SUPABASE_URL: "nope" })).toThrow(
      /VITE_SUPABASE_URL/,
    );
  });
});

describe("createSupabaseClient", () => {
  it("builds a client from valid settings", () => {
    expect(createSupabaseClient(VALID)).toBeDefined();
  });
});
