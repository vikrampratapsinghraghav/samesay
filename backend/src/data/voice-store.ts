import { z } from "zod";
import { check, dbDate, parseRows, parseValue } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

const voiceRow = z
  .object({
    attempt_id: z.uuid(),
    status: z.enum(["processing", "ready", "failed"]),
    created_at: dbDate,
  })
  .transform((r) => ({ attemptId: r.attempt_id, status: r.status, createdAt: r.created_at }));
export type VoiceAttempt = z.output<typeof voiceRow>;

export interface VoiceStore {
  /** Your latest clone attempt, or null. */
  get(userId: string): Promise<VoiceAttempt | null>;
  /** Starts (or restarts) an attempt, recording consent now; refuses GUEST or NO_PROFILE. */
  start(userId: string, attemptId: string): Promise<void>;
  /**
   * Records an attempt's outcome (`voiceId` null = failed). Refuses SUPERSEDED when that
   * attempt was replaced or deleted. Returns the replaced voice id to delete at the provider.
   */
  finish(userId: string, attemptId: string, voiceId: string | null): Promise<string | null>;
  /** Forgets your voice at once; returns its id to delete at the provider, or null. */
  remove(userId: string): Promise<string | null>;
  /**
   * Provider voices still to delete. `finish`, `remove` and account deletion queue the ids they
   * drop in the same transaction; `queueDeletion` adds one the database never recorded.
   */
  queueDeletion(voiceId: string): Promise<void>;
  /** Oldest first. */
  pendingDeletions(limit: number): Promise<string[]>;
  /** Deleted at the provider: done. */
  forgetDeletion(voiceId: string): Promise<void>;
}

const refusal = z.enum(["GUEST", "NO_PROFILE", "SUPERSEDED"]);
const voiceId = z.string().min(1).nullable();

function refuse(error: { message: string } | null): void {
  const known = refusal.safeParse(error?.message);
  if (known.success) throw new StoreRefusal(known.data);
  check(error);
}

export function createSupabaseVoiceStore(db: SupabaseAdmin): VoiceStore {
  return {
    async get(userId) {
      const rows = parseRows(
        voiceRow,
        await db
          .from("voice_clones")
          .select("attempt_id, status, created_at")
          .eq("user_id", userId)
          .limit(1),
      );
      return rows[0] ?? null;
    },

    async start(userId, attemptId) {
      const { error } = await db.rpc("start_voice_clone", { p_user: userId, p_attempt: attemptId });
      refuse(error);
    },

    async finish(userId, attemptId, newVoiceId) {
      const result = await db.rpc("finish_voice_clone", {
        p_user: userId,
        p_attempt: attemptId,
        p_voice_id: newVoiceId,
      });
      refuse(result.error);
      return parseValue(voiceId, result);
    },

    async remove(userId) {
      return parseValue(voiceId, await db.rpc("delete_voice_clone", { p_user: userId }));
    },

    async queueDeletion(id) {
      check((await db.rpc("queue_voice_deletion", { p_voice_id: id })).error);
    },

    async pendingDeletions(limit) {
      return parseValue(
        z.array(z.string().min(1)),
        await db.rpc("pending_voice_deletions", { p_limit: limit }),
      );
    },

    async forgetDeletion(id) {
      check((await db.rpc("forget_voice_deletion", { p_voice_id: id })).error);
    },
  };
}
