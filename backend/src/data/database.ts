/**
 * What the data layer must offer for health checks. Implemented by `supabase-database-health.ts`;
 * without Supabase settings no database is configured and readiness stays "not_ready".
 */
/**
 * The `schema_version()` this code needs. A migration the code depends on bumps both, so
 * /api/ready fails (503) while the database is behind instead of passing with tables missing.
 */
export const REQUIRED_SCHEMA_VERSION = 1;

export interface DatabaseHealth {
  /** Resolves when the database answers a trivial query; rejects otherwise. */
  ping(): Promise<void>;
  /** True only when row-level security is enabled on every table in the public schema. */
  rlsEnabledOnAllTables(): Promise<boolean>;
  /** What `schema_version()` returns; rejects when it's missing or not a whole number. */
  schemaVersion(): Promise<number>;
}
