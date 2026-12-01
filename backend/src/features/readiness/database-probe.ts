import type { DependencyProbe } from "../../domain/readiness.js";
import type { DatabaseHealth } from "../../data/database.js";

/** Database readiness: reachable AND RLS confirmed on every table. Anything less fails. */
export function databaseProbe(db: DatabaseHealth | undefined): DependencyProbe {
  return {
    name: "database",
    async check() {
      if (!db) return { ok: false, detail: "not configured" };
      await db.ping();
      // Read as unknown so only an exact `true` passes, whatever a real client returns.
      const rls: unknown = await db.rlsEnabledOnAllTables();
      return rls === true ? { ok: true } : { ok: false, detail: "rls disabled" };
    },
  };
}
