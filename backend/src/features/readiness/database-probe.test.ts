import { describe, expect, it } from "vitest";
import { REQUIRED_SCHEMA_VERSION, type DatabaseHealth } from "../../data/database.js";
import { databaseProbe } from "./database-probe.js";

const healthy: DatabaseHealth = {
  ping: () => Promise.resolve(),
  rlsEnabledOnAllTables: () => Promise.resolve(true),
  schemaVersion: () => Promise.resolve(REQUIRED_SCHEMA_VERSION),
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

  it("fails when the database is missing migrations the code needs", async () => {
    const behind = {
      ...healthy,
      schemaVersion: () => Promise.resolve(REQUIRED_SCHEMA_VERSION - 1),
    };
    expect(await databaseProbe(behind).check()).toEqual({ ok: false, detail: "schema behind" });
  });

  it("passes when the database is ahead of the code (migrations go out first)", async () => {
    const ahead = { ...healthy, schemaVersion: () => Promise.resolve(REQUIRED_SCHEMA_VERSION + 1) };
    expect(await databaseProbe(ahead).check()).toEqual({ ok: true });
  });

  it("passes when reachable, RLS is on everywhere and the schema is current", async () => {
    expect(await databaseProbe(healthy).check()).toEqual({ ok: true });
  });
});
