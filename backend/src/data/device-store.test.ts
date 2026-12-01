import { describe, expect, it } from "vitest";
import { ConflictError, ServiceUnavailableError } from "../errors/app-error.js";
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

  it("registering replaces the install's old token and keeps only 5 phones", async () => {
    const six = [1, 2, 3, 4, 5, 6].map(row);
    const { store, seen } = fake((req) => ({
      json: req.method !== "GET" ? [] : req.search.get("token") ? [] : six,
    }));
    const { userId, deviceId, platform, kind, environment, token } = {
      token: row(1).token,
      userId: USER,
      deviceId: "phone-1",
      platform: "ios" as const,
      kind: "voip" as const,
      environment: "production" as const,
    };
    await store.register({ token, userId, deviceId, platform, kind, environment });
    const [owner, clearOld, upsert, list, trim] = seen;
    expect(owner?.search.get("token")).toBe(`eq.${token}`);
    expect(clearOld?.method).toBe("DELETE");
    expect(clearOld?.search.get("device_id")).toBe("eq.phone-1");
    expect(clearOld?.search.get("token")).toBe(`neq.${token}`);
    expect(upsert?.method).toBe("POST");
    expect(upsert?.search.get("on_conflict")).toBe("token");
    expect(list?.method).toBe("GET");
    expect(trim?.method).toBe("DELETE");
    expect(trim?.search.get("token")).toBe(`in.(${row(6).token})`);
  });

  const PHONE = {
    token: row(1).token,
    userId: USER,
    deviceId: "phone-1",
    platform: "ios" as const,
    kind: "voip" as const,
    environment: "production" as const,
  };

  it("someone else's token can't be taken over by another install (409)", async () => {
    const other = { ...row(1), user_id: "9b2c1f4e-0000-4000-8000-0000000000ff", device_id: "x" };
    const { store, seen } = fake(() => ({ json: [other] }));
    await expect(store.register(PHONE)).rejects.toBeInstanceOf(ConflictError);
    expect(seen).toHaveLength(1);
  });

  it("the same install signing in to a new account takes its token along", async () => {
    const before = { ...row(1), user_id: "9b2c1f4e-0000-4000-8000-0000000000ff" };
    const { store, seen } = fake((req) => ({
      json: req.method === "GET" && req.search.get("token") ? [before] : [],
    }));
    await store.register(PHONE);
    expect(seen.some((r) => r.method === "POST")).toBe(true);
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
