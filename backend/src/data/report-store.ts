import { z } from "zod";
import { parseValue } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

type ReportReason = "spam" | "abuse" | "impersonation" | "other";

export interface NewReport {
  reporterId: string;
  reportedId: string;
  /** A message the reported person sent in a chat the reporter is in. */
  messageId?: string;
  reason: ReportReason;
  note?: string;
}

export interface ReportStore {
  /** Files a report for review (`file_report()`); refuses NO_PROFILE, NO_MESSAGE or SELF_REPORT. */
  file(report: NewReport): Promise<string>;
}

const reportRefusal = z.enum(["NO_PROFILE", "NO_MESSAGE", "SELF_REPORT"]);

export function createSupabaseReportStore(db: SupabaseAdmin): ReportStore {
  return {
    async file({ reporterId, reportedId, messageId, reason, note }) {
      const result = await db.rpc("file_report", {
        p_reporter: reporterId,
        p_reported: reportedId,
        p_message: messageId ?? null,
        p_reason: reason,
        p_note: note ?? null,
      });
      const refusal = reportRefusal.safeParse(result.error?.message);
      if (refusal.success) throw new StoreRefusal(refusal.data);
      return parseValue(z.uuid(), result);
    },
  };
}
