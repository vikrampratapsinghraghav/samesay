import { describe, expect, it } from "vitest";
import { createSupabaseReportStore } from "./report-store.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const ME = "a2000000-0000-4000-8000-000000000001";
const ANNA = "b2000000-0000-4000-8000-000000000001";
const REPORT = "c2000000-0000-4000-8000-000000000001";

function store(status: number, json: unknown) {
  const sent: unknown[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (_input, init) => {
      sent.push(typeof init?.body === "string" ? JSON.parse(init.body) : undefined);
      return Promise.resolve(
        new Response(JSON.stringify(json), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );
    },
  });
  return { reports: createSupabaseReportStore(db), sent };
}

describe("Supabase report store", () => {
  it("files a report and returns its id", async () => {
    const { reports, sent } = store(200, REPORT);
    await expect(
      reports.file({ reporterId: ME, reportedId: ANNA, reason: "spam", note: "sells things" }),
    ).resolves.toBe(REPORT);
    expect(sent[0]).toEqual({
      p_reporter: ME,
      p_reported: ANNA,
      p_message: null,
      p_reason: "spam",
      p_note: "sells things",
    });
  });

  it.each(["NO_PROFILE", "NO_MESSAGE", "SELF_REPORT"] as const)("%s is a refusal", async (code) => {
    const err: unknown = await store(400, { message: code })
      .reports.file({ reporterId: ME, reportedId: ANNA, reason: "other" })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StoreRefusal);
    expect(err).toMatchObject({ code });
  });

  it("an odd answer is an outage", async () => {
    await expect(
      store(200, 42).reports.file({ reporterId: ME, reportedId: ANNA, reason: "other" }),
    ).rejects.toMatchObject({ status: 503 });
  });
});
