import { describe, expect, it } from "vitest";
import type { DependencyProbe } from "../../domain/readiness.js";
import { createReadinessCheck } from "./readiness.js";

const checkReadiness = (probes: DependencyProbe[], timeoutMs: number) =>
  createReadinessCheck(probes, timeoutMs)();

const probe = (name: string, check: DependencyProbe["check"]): DependencyProbe => ({ name, check });
const ok = probe("db", () => Promise.resolve({ ok: true }));

describe("checkReadiness (fail closed)", () => {
  it("is not ready with no probes", async () => {
    expect(await checkReadiness([], 50)).toEqual({ status: "not_ready", checks: {} });
  });

  it("is ready only when every probe is ok", async () => {
    expect(await checkReadiness([ok], 50)).toEqual({
      status: "ready",
      checks: { db: { ok: true } },
    });
  });

  it("is not ready when one probe fails, and reports which", async () => {
    const bad = probe("cache", () => Promise.resolve({ ok: false, detail: "rls disabled" }));
    expect(await checkReadiness([ok, bad], 50)).toEqual({
      status: "not_ready",
      checks: { db: { ok: true }, cache: { ok: false, detail: "rls disabled" } },
    });
  });

  it("treats a throwing probe as not ready without leaking the message", async () => {
    const boom = probe("db", () => Promise.reject(new Error("password=hunter2")));
    const report = await checkReadiness([boom], 50);
    expect(report).toEqual({ status: "not_ready", checks: { db: { ok: false, detail: "error" } } });
  });

  it("treats a hanging probe as a timeout", async () => {
    const hang = probe("db", () => new Promise(() => undefined));
    expect((await checkReadiness([hang], 20)).checks.db).toEqual({ ok: false, detail: "timeout" });
  });

  it("refuses duplicate probe names at construction", () => {
    expect(() => createReadinessCheck([ok, ok], 50)).toThrow(/Duplicate readiness probe: db/);
  });

  it("treats an ambiguous result as not ready", async () => {
    const vague = probe("db", () => Promise.resolve({ ok: "yes" } as never));
    expect((await checkReadiness([vague], 50)).status).toBe("not_ready");
  });
});
