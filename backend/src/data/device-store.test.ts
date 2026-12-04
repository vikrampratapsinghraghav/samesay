import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseDeviceStore } from "./device-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

interface Seen {
  method: string;
  search: URLSearchParams;
  body: unknown;
}

function fake(answer: (req: Seen) => { status?: number; json: unknown }) {
  const seen: Seen[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const text = typeof init?.body === "string" ? init.body : "";
    const req = {
      method: init?.method ?? "GET",
      search: url.searchParams,
      body: text ? (JSON.parse(text) as unknown) : undefined,
    };
    seen.push(req);
    const { status = 200, json } = answer(req);
    return Promise.resolve(
      new Response(JSON.stringify(json), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );
  };
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch,
  });
  return { store: createSupabaseDeviceStore(db), seen };
}

const USER = "9b2c1f4e-0000-4000-8000-0000000000a1";
const row = (i: number) => ({
  token: `token-${String(i)}`.padEnd(40, "0"),
  user_id: USER,
  device_id: `phone-${String(i)}`,
  platform: "ios",
  kind: "voip",
  environment: "production",
  updated_at: "2026-12-01T12:00:00+00:00",
});

describe("Supabase device store", () => {
  it("lists a person's phones newest first", async () => {
    const { store, seen } = fake(() => ({ json: [row(1)] }));
    expect(await store.forUser(USER)).toEqual([
      {
        token: row(1).token,
        userId: USER,
        deviceId: "phone-1",
        platform: "ios",
        kind: "voip",
        environment: "production",
      },
    ]);
    expect(seen[0]?.search.get("user_id")).toBe(`eq.${USER}`);
    expect(seen[0]?.search.get("order")).toBe("updated_at.desc");
  });

  const PHONE = {
    token: row(1).token,
    userId: USER,
    deviceId: "phone-1",
    platform: "ios" as const,
    kind: "voip" as const,
    environment: "production" as const,
  };

  it("registers in one database transaction (register_device)", async () => {
    const { store, seen } = fake(() => ({ json: null }));
    await store.register(PHONE);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.method).toBe("POST");
    expect(seen[0]?.body).toEqual({
      p_user: USER,
      p_token: PHONE.token,
      p_device_id: "phone-1",
      p_platform: "ios",
      p_kind: "voip",
      p_environment: "production",
    });
  });

  it("someone else's token can't be taken over by another install (409)", async () => {
    const { store } = fake(() => ({
      status: 400,
      json: { code: "P0001", message: "TOKEN_TAKEN", details: null, hint: null },
    }));
    await expect(store.register(PHONE)).rejects.toEqual(new StoreRefusal("TOKEN_TAKEN"));
  });

  it("a deleted account can't register a phone (NO_PROFILE)", async () => {
    const { store } = fake(() => ({
      status: 400,
      json: { code: "P0001", message: "NO_PROFILE", details: null, hint: null },
    }));
    await expect(store.register(PHONE)).rejects.toEqual(new StoreRefusal("NO_PROFILE"));
  });

  it("any other database error while registering is an outage", async () => {
    const { store } = fake(() => ({ status: 500, json: { message: "boom" } }));
    await expect(store.register(PHONE)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it("a person can only remove their own token", async () => {
    const { store, seen } = fake(() => ({ json: [] }));
    await store.remove(USER, "tok");
    expect(seen[0]?.search.get("user_id")).toBe(`eq.${USER}`);
    expect(seen[0]?.search.get("token")).toBe("eq.tok");
  });

  it("a database error is an outage", async () => {
    const { store } = fake(() => ({ status: 500, json: { message: "boom" } }));
    await expect(store.forUser(USER)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});
