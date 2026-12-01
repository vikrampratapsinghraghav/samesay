import type { SupabaseAdmin } from "./supabase-client.js";
import { ServiceUnavailableError } from "../errors/app-error.js";
import type { DatabaseHealth } from "./database.js";

/** Health checks for /api/ready through the server-only `rls_on_all_tables()` function. */
export function createSupabaseDatabaseHealth(db: SupabaseAdmin): DatabaseHealth {
  const rlsCheck = async (): Promise<unknown> => {
    const result = await db.rpc("rls_on_all_tables");
    if (result.error) throw new ServiceUnavailableError(undefined, { cause: result.error });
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
  };
}
