import type { DependencyProbe } from "../../domain/readiness.js";
import { REQUIRED_SCHEMA_VERSION, type DatabaseHealth } from "../../data/database.js";

/**
 * Database readiness: reachable, RLS confirmed on every table, and every migration the code
 * needs applied. Anything less fails.
 */
export function databaseProbe(db: DatabaseHealth | undefined): DependencyProbe {
  return {
    name: "database",
    async check() {
      if (!db) return { ok: false, detail: "not configured" };
      await db.ping();
      // Read as unknown so only an exact `true` passes, whatever a real client returns.
      const rls: unknown = await db.rlsEnabledOnAllTables();
      if (rls !== true) return { ok: false, detail: "rls disabled" };
      // A database ahead of the code is fine: migrations go out before the code that uses them.
      if ((await db.schemaVersion()) < REQUIRED_SCHEMA_VERSION) {
        return { ok: false, detail: "schema behind" };
      }
      return { ok: true };
    },
  };
}
