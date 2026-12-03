import type { FeatureName, Features } from "@samesay/contracts";
import { describe, expect, it } from "vitest";
import type { AuditEntry, UsageDay } from "../../data/admin-store.js";
import { ServiceUnavailableError } from "../../errors/app-error.js";
import { createLogger } from "../../lib/logger.js";
import { createAdmin } from "./admin.js";

const ADMIN = "a4000000-0000-4000-8000-000000000001";
const DAY: UsageDay = {
  day: "2026-12-03",
  newPeople: 1,
  activePeople: 2,
  messages: 3,
  translatedMessages: 2,
  calls: 1,
  answeredCalls: 1,
  callMinutes: 4,
  translatedCallMinutes: 4,
};

function setup({ auditFails = false } = {}) {
  const audited: AuditEntry[] = [];
  const events: string[] = [];
  const logs: Record<string, unknown>[] = [];
  let features: Features = { calls: true, translation: true, voiceCloning: true };
  let forgotten = 0;
  const admin = createAdmin({
    store: {
      audit: (entry) => {
        events.push(`audit:${entry.action}`);
        if (auditFails) return Promise.reject(new ServiceUnavailableError());
        audited.push(entry);
        return Promise.resolve();
      },
      recentAudit: (limit) =>
        Promise.resolve(
          audited.slice(0, limit).map((e, i) => ({ ...e, id: i + 1, createdAt: new Date(0) })),
        ),
      usage: (days) => {
        events.push(`usage:${String(days)}`);
        return Promise.resolve([DAY]);
      },
    },
    features: {
      all: () => Promise.resolve(features),
      set: (name: FeatureName, enabled: boolean) => {
        events.push(`set:${name}`);
        features = { ...features, [name]: enabled };
        return Promise.resolve();
      },
    },
    onSwitched: () => {
      forgotten++;
    },
    logger: createLogger({
      level: "debug",
      write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
    }),
  });
  return { admin, audited, events, logs, forgotten: () => forgotten };
}

describe("admin", () => {
  it("flips a switch: audited first, then saved, cache dropped, logged", async () => {
    const { admin, audited, events, logs, forgotten } = setup();
    await expect(admin.setFeature(ADMIN, "calls", false)).resolves.toEqual({
      calls: false,
      translation: true,
      voiceCloning: true,
    });
    expect(events).toEqual(["audit:feature.set", "set:calls"]);
    expect(audited[0]).toEqual({
      adminId: ADMIN,
      action: "feature.set",
      target: "calls",
      details: { enabled: false },
    });
    expect(forgotten()).toBe(1);
    expect(logs.find((l) => l["msg"] === "feature switched")).toMatchObject({
      adminId: ADMIN,
      feature: "calls",
      enabled: false,
    });
  });

  it("reads usage, audited", async () => {
    const { admin, events } = setup();
    await expect(admin.usage(ADMIN, 7)).resolves.toEqual([DAY]);
    expect(events).toEqual(["audit:usage.read", "usage:7"]);
  });

  it("reads the audit log, and that read is audited too", async () => {
    const { admin } = setup();
    const rows = await admin.audit(ADMIN, 10);
    expect(rows.map((r) => r.action)).toEqual(["audit.read"]);
  });

  it("no audit row, no action: a failed audit write is 503 and nothing changes", async () => {
    const { admin, events } = setup({ auditFails: true });
    await expect(admin.setFeature(ADMIN, "calls", false)).rejects.toThrow(ServiceUnavailableError);
    await expect(admin.usage(ADMIN, 7)).rejects.toThrow(ServiceUnavailableError);
    expect(events).toEqual(["audit:feature.set", "audit:usage.read"]);
  });
});
