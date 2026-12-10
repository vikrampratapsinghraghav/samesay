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

  it("reads the call's languages and voices", async () => {
    const rows = [
      { id: "a", lang: "en", voice_id: "v1", is_guest: false },
      { id: "b", lang: "uz", voice_id: null, is_guest: true },
    ];
    await expect(store(200, rows).languages(["a", "b"])).resolves.toEqual([
      { userId: "a", lang: "en", voiceId: "v1", isGuest: false },
      { userId: "b", lang: "uz", voiceId: null, isGuest: true },
    ]);
  });

  it("reads today's translated seconds, and refuses a nonsense answer", async () => {
    await expect(store(200, 300).translatedSecondsToday("a")).resolves.toBe(300);
    await expect(store(200, -5).translatedSecondsToday("a")).rejects.toThrow();
  });

  it("finds someone by exact username, lowercased", async () => {
    const row = {
      id: "9b2c1f4e-0000-4000-8000-0000000000b1",
      display_name: "Anna",
      username: "anna",
      lang: "uz",
      last_seen_at: "2026-12-03T09:30:00+00:00",
    };
    await expect(store(200, [row]).findByUsername("Anna")).resolves.toEqual({
      id: row.id,
      name: "Anna",
      username: "anna",
      lang: "uz",
      lastSeenAt: new Date("2026-12-03T09:30:00Z"),
    });
    await expect(store(200, []).findByUsername("nobody")).resolves.toBeNull();
  });
  it("reads several people at once, never their phone or voice", async () => {
    const row = {
      id: "9b2c1f4e-0000-4000-8000-0000000000b1",
      display_name: "Anna",
      username: "anna",
      lang: "uz",
      last_seen_at: null,
    };
    await expect(store(200, [row]).people([row.id])).resolves.toEqual([
      { id: row.id, name: "Anna", username: "anna", lang: "uz", lastSeenAt: null },
    ]);
    await expect(store(200, []).people([])).resolves.toEqual([]);
  });

  it("searches people through search_people(), refusing an odd answer", async () => {
    const row = {
      id: "9b2c1f4e-0000-4000-8000-0000000000b1",
      display_name: "Zarina",
      username: "zarina",
      lang: "uz",
      last_seen_at: null,
    };
    await expect(store(200, [row]).search("me", "zar", 10)).resolves.toEqual([
      { id: row.id, name: "Zarina", username: "zarina", lang: "uz", lastSeenAt: null },
    ]);
    await expect(store(200, [{ id: "not-a-uuid" }]).search("me", "zar", 10)).rejects.toThrow();
    await expect(store(500, { message: "down" }).search("me", "zar", 10)).rejects.toThrow();
  });

  it("records that someone was seen through touch_last_seen()", async () => {
    await expect(store(200, null).touchLastSeen("a")).resolves.toBeUndefined();
    await expect(store(500, { message: "down" }).touchLastSeen("a")).rejects.toThrow();
  });

  it("finds someone by phone: id from the lookup function, then their public profile", async () => {
    const id = "9b2c1f4e-0000-4000-8000-0000000000b1";
    const row = { id, display_name: "Anna", username: "anna", lang: "uz", last_seen_at: null };
    const calls: string[] = [];
    const db = createSupabaseAdmin({
      url: "https://example.supabase.co",
      secretKey: "your-secret-key",
      fetch: (input, init) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        calls.push(`${url} ${typeof init?.body === "string" ? init.body : ""}`);
        const json = url.includes("/rpc/") ? id : [row];
        return Promise.resolve(
          new Response(JSON.stringify(json), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        );
      },
    });
    await expect(createSupabaseProfileStore(db).findByPhone("+998901234567")).resolves.toEqual({
      id,
      name: "Anna",
      username: "anna",
      lang: "uz",
      lastSeenAt: null,
    });
    expect(calls[0]).toContain("find_profile_by_phone");
    expect(calls[0]).toContain('"p_phone":"998901234567"');
  });

  it("is null when no account has that phone", async () => {
    await expect(store(200, null).findByPhone("+998900000000")).resolves.toBeNull();
  });
});
