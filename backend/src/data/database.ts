/**
 * What the data layer must offer for health checks. Implemented by `supabase-database-health.ts`;
 * without Supabase settings no database is configured and readiness stays "not_ready".
 */
export interface DatabaseHealth {
  /** Resolves when the database answers a trivial query; rejects otherwise. */
  ping(): Promise<void>;
  /** True only when row-level security is enabled on every table in the public schema. */
  rlsEnabledOnAllTables(): Promise<boolean>;
}
