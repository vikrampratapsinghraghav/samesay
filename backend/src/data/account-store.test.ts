import { describe, expect, it } from "vitest";
import { createSupabaseAccountStore } from "./account-store.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const ID = "a1000000-0000-4000-8000-000000000001";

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
  return { accounts: createSupabaseAccountStore(db), calls };
}

const row = {
  id: ID,
  display_name: "Vikram",
  username: "vikram",
  lang: "en",
  is_guest: false,
  has_voice: true,
  phone: "+998901234567",
  username_changed_at: "2026-12-01T10:00:00+00:00",
};

describe("Supabase account store", () => {
  it("reads your own profile with phone and flags", async () => {
    await expect(store(200, [row]).accounts.me(ID)).resolves.toEqual({
      id: ID,
      name: "Vikram",
      username: "vikram",
      lang: "en",
      isGuest: false,
      hasVoice: true,
      phone: "+998901234567",
      usernameChangedAt: new Date("2026-12-01T10:00:00Z"),
    });
  });

  it("is null without a profile", async () => {
    await expect(store(200, []).accounts.me(ID)).resolves.toBeNull();
  });

  it("odd rows are an outage, not data", async () => {
    await expect(store(200, [{ ...row, phone: 5 }]).accounts.me(ID)).rejects.toMatchObject({
      status: 503,
    });
  });

  it("saves a new name and language", async () => {
    const { accounts, calls } = store(200, null);
    await accounts.update(ID, { name: "Vik", lang: "uz" });
    expect(calls[0]?.body).toEqual({ display_name: "Vik", lang: "uz" });
  });

  it("says who owns a username", async () => {
    await expect(store(200, [{ id: ID }]).accounts.usernameOwner("vikram")).resolves.toBe(ID);
    await expect(store(200, []).accounts.usernameOwner("vikram")).resolves.toBeNull();
  });

  it("deletes the account through delete_account()", async () => {
    const { accounts, calls } = store(200, null);
    await accounts.remove(ID);
    expect(calls[0]?.url).toContain("/rpc/delete_account");
    expect(calls[0]?.body).toEqual({ p_user: ID });
  });

  it("a failed delete is an outage, never a silent success", async () => {
    await expect(store(500, { message: "boom" }).accounts.remove(ID)).rejects.toMatchObject({
      status: 503,
    });
  });

  it("never renames a deleted account", async () => {
    const { accounts, calls } = store(200, null);
    await accounts.update(ID, { name: "Vik" });
    expect(calls[0]?.url).toContain("deleted_at=is.null");
  });

  it.each(["USERNAME_TAKEN", "USERNAME_INVALID", "TOO_SOON", "NO_PROFILE"] as const)(
    "turns the database's %s into a refusal",
    async (code) => {
      const err: unknown = await store(400, { message: code, code: "P0001" })
        .accounts.setUsername(ID, "vikram")
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(StoreRefusal);
      expect(err).toMatchObject({ code });
    },
  );

  it("any other database error is an outage", async () => {
    await expect(
      store(500, { message: "boom" }).accounts.setUsername(ID, "vikram"),
    ).rejects.toMatchObject({ status: 503 });
  });
});
