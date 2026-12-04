import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { createSupabaseAdminStore } from "./admin-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const ADMIN = "a4000000-0000-4000-8000-000000000001";

function store(status: number, json: unknown) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (input, init) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        method: init?.method ?? "GET",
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
  return { admin: createSupabaseAdminStore(db), calls };
}

describe("Supabase admin store", () => {
  it("appends one audit row", async () => {
    const { admin, calls } = store(201, null);
    await admin.audit({ adminId: ADMIN, action: "usage.read", target: null, details: { days: 7 } });
    expect(calls[0]).toMatchObject({
      method: "POST",
      body: { admin_id: ADMIN, action: "usage.read", target: null, details: { days: 7 } },
    });
    expect(calls[0]?.url).toContain("/admin_audit");
  });

  it("a failed audit write is an outage", async () => {
    await expect(
      store(500, { message: "down" }).admin.audit({
        adminId: ADMIN,
        action: "usage.read",
        target: null,
        details: {},
      }),
    ).rejects.toThrow(ServiceUnavailableError);
  });

  it("reads the newest audit rows", async () => {
    const { admin, calls } = store(200, [
      {
        id: 2,
        admin_id: ADMIN,
        action: "feature.set",
        target: "calls",
        details: { enabled: false },
        created_at: "2026-12-03T10:00:00+00:00",
      },
    ]);
    await expect(admin.recentAudit(10)).resolves.toEqual([
      {
        id: 2,
        adminId: ADMIN,
        action: "feature.set",
        target: "calls",
        details: { enabled: false },
        createdAt: new Date("2026-12-03T10:00:00Z"),
      },
    ]);
    expect(calls[0]?.url).toContain("order=created_at.desc");
    expect(calls[0]?.url).toContain("limit=10");
  });

  it("reads daily usage through admin_usage()", async () => {
    const day = {
      day: "2026-12-03",
      new_people: 2,
      active_people: 5,
      messages: 40,
      translated_messages: 30,
      calls: 4,
      answered_calls: 3,
      call_minutes: 12,
      translated_call_minutes: 10,
    };
    const { admin, calls } = store(200, [day]);
    await expect(admin.usage(7)).resolves.toEqual([
      {
        day: "2026-12-03",
        newPeople: 2,
        activePeople: 5,
        messages: 40,
        translatedMessages: 30,
        calls: 4,
        answeredCalls: 3,
        callMinutes: 12,
        translatedCallMinutes: 10,
      },
    ]);
    expect(calls[0]?.body).toEqual({ p_days: 7 });
    await expect(store(200, [{ ...day, calls: -1 }]).admin.usage(7)).rejects.toThrow(
      ServiceUnavailableError,
    );
  });

  it("asks is_admin()", async () => {
    const { admin, calls } = store(200, true);
    await expect(admin.isAdmin(ADMIN)).resolves.toBe(true);
    expect(calls[0]?.url).toContain("/rpc/is_admin");
    expect(calls[0]?.body).toEqual({ p_user: ADMIN });
    await expect(store(200, "yes").admin.isAdmin(ADMIN)).rejects.toThrow(ServiceUnavailableError);
  });
});
