import { describe, expect, it } from "vitest";
import type { NewReport, ReportStore } from "../../data/report-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import { createLogger } from "../../lib/logger.js";
import { createReports } from "./reports.js";

const ME = "a2000000-0000-4000-8000-000000000001";
const ANNA = "b2000000-0000-4000-8000-000000000001";
const REPORT = "c2000000-0000-4000-8000-000000000001";

function setup({ refusal, left = 19 }: { refusal?: StoreRefusal["code"]; left?: number } = {}) {
  const filed: NewReport[] = [];
  const logs: Record<string, unknown>[] = [];
  const store: ReportStore = {
    file: (r) => {
      if (refusal) return Promise.reject(new StoreRefusal(refusal));
      filed.push(r);
      return Promise.resolve(REPORT);
    },
  };
  const keys: string[] = [];
  const reports = createReports({
    reports: store,
    budget: {
      take: (key) => {
        keys.push(key);
        return Promise.resolve(left);
      },
    },
    logger: createLogger({
      level: "debug",
      write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
    }),
  });
  return { reports, filed, logs, keys };
}

describe("reports", () => {
  it("files a report and logs its id and reason, never the note", async () => {
    const { reports, filed, logs, keys } = setup();
    const id = await reports.file({
      reporterId: ME,
      reportedId: ANNA,
      reason: "abuse",
      note: "rude words",
    });
    expect(id).toBe(REPORT);
    expect(filed).toEqual([
      { reporterId: ME, reportedId: ANNA, reason: "abuse", note: "rude words" },
    ]);
    expect(keys).toEqual([`reports:${ME}`]);
    expect(logs).toContainEqual(
      expect.objectContaining({ msg: "report filed", reportId: REPORT, reason: "abuse" }),
    );
    expect(JSON.stringify(logs)).not.toContain("rude words");
  });

  it("more than 20 reports a day is 429", async () => {
    const { reports, filed } = setup({ left: -1 });
    await expect(
      reports.file({ reporterId: ME, reportedId: ANNA, reason: "spam" }),
    ).rejects.toMatchObject({ status: 429 });
    expect(filed).toEqual([]);
  });

  it.each([
    ["SELF_REPORT", 400],
    ["NO_PROFILE", 404],
    ["NO_MESSAGE", 404],
  ] as const)("the database's %s becomes a %i", async (refusal, status) => {
    const { reports } = setup({ refusal });
    await expect(
      reports.file({ reporterId: ME, reportedId: ANNA, reason: "spam" }),
    ).rejects.toMatchObject({ status });
  });
});
