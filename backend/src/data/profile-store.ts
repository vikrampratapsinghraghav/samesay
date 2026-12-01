import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";
import type { SupabaseAdmin } from "./supabase-client.js";

export interface ProfileStore {
  /** The name shown on the other person's ringing screen; null when there's no profile. */
  displayName(userId: string): Promise<string | null>;
}

const nameRows = z.array(z.object({ display_name: z.string() }));

export function createSupabaseProfileStore(db: SupabaseAdmin): ProfileStore {
  return {
    async displayName(userId) {
      const { data, error } = await db
        .from("profiles")
        .select("display_name")
        .eq("id", userId)
        .limit(1);
      if (error) throw new ServiceUnavailableError(undefined, { cause: error });
      const parsed = nameRows.safeParse(data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data[0]?.display_name ?? null;
    },
  };
}
