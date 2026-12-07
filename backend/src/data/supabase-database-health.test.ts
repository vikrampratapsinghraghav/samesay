import { describe, expect, it } from "vitest";
import { createSupabaseAdmin } from "./supabase-client.js";
import { createSupabaseDatabaseHealth } from "./supabase-database-health.js";

function health(status: number, json: unknown) {
  const calls: string[] = [];
  const fetch = (input: string | URL | Request): Promise<Response> => {
    calls.push(new URL(input instanceof Request ? input.url : String(input)).pathname);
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
  return { health: createSupabaseDatabaseHealth(db), calls };
}

describe("Supabase database health", () => {
  it("ping succeeds when the database answers", async () => {
    const { health: h, calls } = health(200, true);
    await expect(h.ping()).resolves.toBeUndefined();
    expect(calls).toEqual(["/rest/v1/rpc/rls_on_all_tables"]);
  });

  it("ping fails when the database doesn't answer properly", async () => {
    await expect(health(503, { message: "down" }).health.ping()).rejects.toThrow();
  });

  it("reports row-level security on every table only for an exact true", async () => {
    await expect(health(200, true).health.rlsEnabledOnAllTables()).resolves.toBe(true);
    await expect(health(200, false).health.rlsEnabledOnAllTables()).resolves.toBe(false);
    await expect(health(200, "true").health.rlsEnabledOnAllTables()).resolves.toBe(false);
  });

  it("the security check fails when the database errors", async () => {
    await expect(health(500, { message: "boom" }).health.rlsEnabledOnAllTables()).rejects.toThrow();
  });

  it("reads the schema version as a whole number", async () => {
    const { health: h, calls } = health(200, 3);
    await expect(h.schemaVersion()).resolves.toBe(3);
    expect(calls).toEqual(["/rest/v1/rpc/schema_version"]);
  });

  it("treats a missing or odd schema version as an outage", async () => {
    await expect(health(200, "3").health.schemaVersion()).rejects.toThrow();
    await expect(health(200, 1.5).health.schemaVersion()).rejects.toThrow();
    await expect(health(404, { message: "no function" }).health.schemaVersion()).rejects.toThrow();
  });
});
