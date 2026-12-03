import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { createSupabaseFeatureStore } from "./feature-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const ADMIN = "a4000000-0000-4000-8000-000000000001";

function store(status: number, json: unknown) {
  const calls: { url: string; body: unknown }[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (input, init) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      return Promise.resolve(
        new Response(JSON.stringify(json), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );
    },
  });
  return { features: createSupabaseFeatureStore(db), calls };
}

describe("Supabase feature store", () => {
  it("a missing row means on", async () => {
    const { features } = store(200, [{ name: "calls", enabled: false }]);
    await expect(features.all()).resolves.toEqual({
      calls: false,
      translation: true,
      voiceCloning: true,
    });
  });

  it("an odd row is an outage, never a guess", async () => {
    await expect(store(200, [{ name: "calls", enabled: "no" }]).features.all()).rejects.toThrow(
      ServiceUnavailableError,
    );
    await expect(store(500, { message: "down" }).features.all()).rejects.toThrow(
      ServiceUnavailableError,
    );
  });

  it("switches through set_feature(), recording the admin", async () => {
    const { features, calls } = store(200, null);
    await features.set("voiceCloning", false, ADMIN);
    expect(calls[0]?.url).toContain("/rpc/set_feature");
    expect(calls[0]?.body).toEqual({ p_name: "voice_cloning", p_enabled: false, p_admin: ADMIN });
  });
});
