import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const supabaseEnvSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

/** Reads the Supabase settings or throws a message naming every missing or bad var. */
export function readSupabaseEnv(env: Record<string, unknown>): SupabaseEnv {
  const result = supabaseEnvSchema.safeParse(env);
  if (!result.success) {
    const vars = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Supabase is not configured: set ${vars} in app/.env.local (see .env.example)`);
  }
  return result.data;
}

/** The app's Supabase client, built from the VITE_SUPABASE_* vars. */
export function createSupabaseClient(env: Record<string, unknown> = import.meta.env) {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = readSupabaseEnv(env);
  return createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY);
}
