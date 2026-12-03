import { z } from "zod";
import { check, parseRows } from "./postgrest.js";
import { StoreRefusal } from "./store-refusal.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface BlockStore {
  /** Blocks someone (`block_user()`); refuses SELF_BLOCK or NO_PROFILE. A repeat changes nothing. */
  block(userId: string, otherId: string): Promise<void>;
  /** Lifts your block on someone; nothing happens if there was none. */
  unblock(userId: string, otherId: string): Promise<void>;
  /** The ids of the people you blocked, newest first. */
  blockedBy(userId: string): Promise<string[]>;
  /** Whether `blockerId` has blocked `blockedId`. */
  hasBlocked(blockerId: string, blockedId: string): Promise<boolean>;
}

const blockRefusal = z.enum(["SELF_BLOCK", "NO_PROFILE"]);
const blockedRow = z.object({ blocked_id: z.uuid() });

export function createSupabaseBlockStore(db: SupabaseAdmin): BlockStore {
  return {
    async block(userId, otherId) {
      const { error } = await db.rpc("block_user", { p_user: userId, p_other: otherId });
      const refusal = blockRefusal.safeParse(error?.message);
      if (refusal.success) throw new StoreRefusal(refusal.data);
      check(error);
    },

    async unblock(userId, otherId) {
      const { error } = await db
        .from("blocks")
        .delete()
        .eq("blocker_id", userId)
        .eq("blocked_id", otherId);
      check(error);
    },

    async blockedBy(userId) {
      const rows = parseRows(
        blockedRow,
        await db
          .from("blocks")
          .select("blocked_id")
          .eq("blocker_id", userId)
          .order("created_at", { ascending: false })
          .limit(500),
      );
      return rows.map((r) => r.blocked_id);
    },

    async hasBlocked(blockerId, blockedId) {
      const rows = parseRows(
        blockedRow,
        await db
          .from("blocks")
          .select("blocked_id")
          .eq("blocker_id", blockerId)
          .eq("blocked_id", blockedId)
          .limit(1),
      );
      return rows.length > 0;
    },
  };
}
