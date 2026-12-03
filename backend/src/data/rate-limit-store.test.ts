import { describe, expect, it } from "vitest";
import { createSupabaseRateLimitStore } from "./rate-limit-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

function store(status: number, json: unknown) {
  const sent: unknown[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (_input, init) => {
      sent.push(JSON.parse(typeof init?.body === "string" ? init.body : "{}"));
      return Promise.resolve(
        new Response(JSON.stringify(json), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );
    },
  });
  return { limits: createSupabaseRateLimitStore(db), sent };
}

describe("Supabase rate limit store", () => {
  it("counts a request for the key and returns what's left", async () => {
    const { limits, sent } = store(200, 41);
    await expect(limits.take("api:u1", 60, 60)).resolves.toBe(41);
    expect(sent[0]).toEqual({ p_key: "api:u1", p_max: 60, p_window_seconds: 60, p_cost: 1 });
  });

  it("can't check means it rejects (the guard answers 503, never lets it through)", async () => {
    await expect(store(500, { message: "down" }).limits.take("k", 1, 1)).rejects.toThrow();
    await expect(store(200, "lots").limits.take("k", 1, 1)).rejects.toThrow();
  });

  it("peeks at what's left without counting", async () => {
    const { limits, sent } = store(200, 700);
    await expect(limits.peek("chat-chars:u1", 3000, 86_400)).resolves.toBe(700);
    expect(sent[0]).toEqual({ p_key: "chat-chars:u1", p_max: 3000, p_window_seconds: 86_400 });
  });
});
