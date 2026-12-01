import { describe, expect, it } from "vitest";
import { createSupabaseProfileStore } from "./profile-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const store = (status: number, json: unknown) =>
  createSupabaseProfileStore(
    createSupabaseAdmin({
      url: "https://example.supabase.co",
      secretKey: "your-secret-key",
      fetch: () =>
        Promise.resolve(
          new Response(JSON.stringify(json), {
            status,
            headers: { "content-type": "application/json" },
          }),
        ),
    }),
  );

describe("Supabase profile store", () => {
  it("reads a person's display name", async () => {
    await expect(store(200, [{ display_name: "Vikram" }]).displayName("u")).resolves.toBe("Vikram");
  });

  it("is null when there's no profile", async () => {
    await expect(store(200, []).displayName("u")).resolves.toBeNull();
  });

  it("a database error rejects", async () => {
    await expect(store(500, { message: "boom" }).displayName("u")).rejects.toThrow();
  });
});
