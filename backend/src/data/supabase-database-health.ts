import { z } from "zod";
import { ServiceUnavailableError } from "../errors/app-error.js";
import type { SupabaseAdmin } from "./supabase-client.js";
import { check } from "./postgrest.js";
import type { DatabaseHealth } from "./database.js";

/** Health checks for /api/ready through the server-only `rls_on_all_tables()` and `schema_version()`. */
export function createSupabaseDatabaseHealth(db: SupabaseAdmin): DatabaseHealth {
  const rlsCheck = async (): Promise<unknown> => {
    const result = await db.rpc("rls_on_all_tables");
    check(result.error);
    const data: unknown = result.data;
    return data;
  };
  return {
    async ping() {
      await rlsCheck();
    },
    async rlsEnabledOnAllTables() {
      return (await rlsCheck()) === true;
    },
    async schemaVersion() {
      const result = await db.rpc("schema_version");
      check(result.error);
      const parsed = z.number().int().safeParse(result.data);
      if (!parsed.success) throw new ServiceUnavailableError(undefined, { cause: parsed.error });
      return parsed.data;
    },
  };
}
