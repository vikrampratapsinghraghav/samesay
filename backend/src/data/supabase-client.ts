import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database-types.js";

export type SupabaseAdmin = SupabaseClient<Database>;

/** Server-only Supabase client with the secret key. Never sent to apps; bypasses row-level security. */
export function createSupabaseAdmin({
  url,
  secretKey,
  fetch,
}: {
  url: string;
  secretKey: string;
  fetch?: typeof globalThis.fetch;
}): SupabaseAdmin {
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(fetch ? { global: { fetch } } : {}),
  });
}
