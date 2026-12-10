import { z } from "zod";

/**
 * Public settings baked into the build (EXPO_PUBLIC_*). No secrets: only the API URL and the
 * Supabase publishable key. `mock` runs the whole app against the in-memory backend (tests,
 * screenshots, trying it without a server). Fails fast with the names of the bad vars.
 */
const envSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("mock") }),
  z.object({
    mode: z.literal("live"),
    apiUrl: z.url({ protocol: /^https$/ }),
    supabaseUrl: z.url({ protocol: /^https$/ }),
    supabasePublishableKey: z.string().min(1),
  }),
]);

export type AppEnv = z.infer<typeof envSchema>;

export type RawEnv = {
  EXPO_PUBLIC_API_MODE?: string | undefined;
  EXPO_PUBLIC_API_URL?: string | undefined;
  EXPO_PUBLIC_SUPABASE_URL?: string | undefined;
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string | undefined;
};

/** Live when an API URL is set, unless EXPO_PUBLIC_API_MODE says mock. */
export function readEnv(raw: RawEnv): AppEnv {
  const mode = raw.EXPO_PUBLIC_API_MODE ?? (raw.EXPO_PUBLIC_API_URL ? "live" : "mock");
  const result = envSchema.safeParse({
    mode,
    apiUrl: raw.EXPO_PUBLIC_API_URL,
    supabaseUrl: raw.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: raw.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!result.success) {
    const names: Record<string, string> = {
      mode: "EXPO_PUBLIC_API_MODE",
      apiUrl: "EXPO_PUBLIC_API_URL",
      supabaseUrl: "EXPO_PUBLIC_SUPABASE_URL",
      supabasePublishableKey: "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    };
    const vars = result.error.issues.map((i) => names[String(i.path[0])] ?? i.path.join("."));
    throw new Error(
      `Samesay is not configured: fix ${[...new Set(vars)].join(", ")} (see .env.example)`,
    );
  }
  return result.data;
}

/** Expo inlines each EXPO_PUBLIC_* only when it is read by its full name, so list them. */
export const env: AppEnv = readEnv({
  EXPO_PUBLIC_API_MODE: process.env["EXPO_PUBLIC_API_MODE"],
  EXPO_PUBLIC_API_URL: process.env["EXPO_PUBLIC_API_URL"],
  EXPO_PUBLIC_SUPABASE_URL: process.env["EXPO_PUBLIC_SUPABASE_URL"],
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env["EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
});
