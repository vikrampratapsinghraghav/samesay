import type { FeatureName, Features } from "@samesay/contracts";
import { z } from "zod";
import { check, parseRows } from "./postgrest.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface FeatureStore {
  /** Every switch; a switch with no row is on, so a fresh database works. */
  all(): Promise<Features>;
  /** Flips one switch (`set_feature()`), recording which admin did it. */
  set(name: FeatureName, enabled: boolean, adminId: string): Promise<void>;
}

/** Feature name in the API ↔ row name in `feature_switches`. */
const ROW_NAMES = {
  calls: "calls",
  translation: "translation",
  voiceCloning: "voice_cloning",
} as const satisfies Record<FeatureName, string>;

const switchRow = z.object({
  name: z.enum(["calls", "translation", "voice_cloning"]),
  enabled: z.boolean(),
});

export function createSupabaseFeatureStore(db: SupabaseAdmin): FeatureStore {
  return {
    async all() {
      const rows = parseRows(switchRow, await db.from("feature_switches").select("name, enabled"));
      const on = (name: FeatureName) =>
        rows.find((r) => r.name === ROW_NAMES[name])?.enabled ?? true;
      return {
        calls: on("calls"),
        translation: on("translation"),
        voiceCloning: on("voiceCloning"),
      };
    },

    async set(name, enabled, adminId) {
      const { error } = await db.rpc("set_feature", {
        p_name: ROW_NAMES[name],
        p_enabled: enabled,
        p_admin: adminId,
      });
      check(error);
    },
  };
}
