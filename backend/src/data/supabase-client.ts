import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database-types.js";

export type SupabaseAdmin = SupabaseClient<Database>;

/** How long one database request may take before it's abandoned (and the caller gets a 503). */
const DB_TIMEOUT_MS = 5000;

/** fetch that gives up after `ms`, on top of any signal the caller already passed. */
export function fetchWithTimeout(
  ms: number,
  base: typeof globalThis.fetch = globalThis.fetch,
): typeof globalThis.fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(ms);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return base(input, { ...init, signal });
  };
}

/** Server-only Supabase client with the secret key. Never sent to apps; bypasses row-level security. */
export function createSupabaseAdmin({
  url,
  secretKey,
  fetch = globalThis.fetch,
  timeoutMs = DB_TIMEOUT_MS,
}: {
  url: string;
  secretKey: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}): SupabaseAdmin {
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: fetchWithTimeout(timeoutMs, fetch) },
  });
}
