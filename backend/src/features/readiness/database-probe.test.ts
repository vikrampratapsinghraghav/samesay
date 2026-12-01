import { describe, expect, it } from "vitest";
import type { DatabaseHealth } from "../../data/database.js";
import { databaseProbe } from "./database-probe.js";

const healthy: DatabaseHealth = {
  ping: () => Promise.resolve(),
  rlsEnabledOnAllTables: () => Promise.resolve(true),
};

describe("databaseProbe", () => {
  it("fails when no database is configured", async () => {
    expect(await databaseProbe(undefined).check()).toEqual({ ok: false, detail: "not configured" });
  });

  it("fails when the database is unreachable", async () => {
    const down = { ...healthy, ping: () => Promise.reject(new Error("ECONNREFUSED")) };
    await expect(databaseProbe(down).check()).rejects.toThrow();
  });

  it("fails unless RLS is confirmed on every table", async () => {
    const noRls = { ...healthy, rlsEnabledOnAllTables: () => Promise.resolve(false) };
    expect(await databaseProbe(noRls).check()).toEqual({ ok: false, detail: "rls disabled" });
  });

  it("passes when reachable and RLS is on everywhere", async () => {
    expect(await databaseProbe(healthy).check()).toEqual({ ok: true });
  });
});
