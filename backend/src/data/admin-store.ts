import { z } from "zod";
import { check, dbDate, parseRows, parseValue } from "./postgrest.js";
import type { SupabaseAdmin } from "./supabase-client.js";

type AuditDetails = Record<string, string | number | boolean | null>;

export interface AuditEntry {
  adminId: string;
  /** What was done, e.g. `feature.set`, `usage.read`. */
  action: string;
  /** What it was done to (a feature name), or null. */
  target: string | null;
  /** Ids, numbers and flags only, never names or message text. */
  details: AuditDetails;
}

export interface AdminStore {
  /** Whether this person is an admin (`is_admin()`: listed in `admins`, not deleted or a guest). */
  isAdmin(userId: string): Promise<boolean>;
  /** Appends one row to the append-only audit log; a failed write rejects (503). */
  audit(entry: AuditEntry): Promise<void>;
  /** The newest audit rows first. */
  recentAudit(limit: number): Promise<(AuditEntry & { id: number; createdAt: Date })[]>;
  /** One row of counts per UTC day, oldest first (`admin_usage()`). */
  usage(days: number): Promise<UsageDay[]>;
}

const count = z.number().int().nonnegative();
const usageRow = z
  .object({
    day: z.iso.date(),
    new_people: count,
    active_people: count,
    messages: count,
    translated_messages: count,
    calls: count,
    answered_calls: count,
    call_minutes: count,
    translated_call_minutes: count,
  })
  .transform((r) => ({
    day: r.day,
    newPeople: r.new_people,
    activePeople: r.active_people,
    messages: r.messages,
    translatedMessages: r.translated_messages,
    calls: r.calls,
    answeredCalls: r.answered_calls,
    callMinutes: r.call_minutes,
    translatedCallMinutes: r.translated_call_minutes,
  }));
export type UsageDay = z.output<typeof usageRow>;

const auditRow = z
  .object({
    id: z.number().int(),
    admin_id: z.uuid(),
    action: z.string(),
    target: z.string().nullable(),
    details: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
    created_at: dbDate,
  })
  .transform((r) => ({
    id: r.id,
    adminId: r.admin_id,
    action: r.action,
    target: r.target,
    details: r.details,
    createdAt: r.created_at,
  }));

export function createSupabaseAdminStore(db: SupabaseAdmin): AdminStore {
  return {
    async isAdmin(userId) {
      return parseValue(z.boolean(), await db.rpc("is_admin", { p_user: userId }));
    },

    async audit({ adminId, action, target, details }) {
      const { error } = await db
        .from("admin_audit")
        .insert({ admin_id: adminId, action, target, details });
      check(error);
    },

    async recentAudit(limit) {
      return parseRows(
        auditRow,
        await db
          .from("admin_audit")
          .select("id, admin_id, action, target, details, created_at")
          .order("created_at", { ascending: false })
          .limit(limit),
      );
    },

    async usage(days) {
      return parseRows(usageRow, await db.rpc("admin_usage", { p_days: days }));
    },
  };
}
