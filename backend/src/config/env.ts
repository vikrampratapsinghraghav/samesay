import { z } from "zod";

const secret = (min: number) => z.string().min(min, `must be at least ${String(min)} characters`);

const envSchema = z
  .object({
    // Runtime
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    BODY_LIMIT_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(64 * 1024),
    READINESS_TIMEOUT_MS: z.coerce.number().int().min(100).max(10_000).default(2000),

    // Secrets: optional in development, required in production (see superRefine)
    SESSION_SECRET: secret(32).optional(),
    SUPABASE_URL: z.url({ protocol: /^https$/ }).optional(),
    SUPABASE_SECRET_KEY: secret(20).optional(),
    LIVEKIT_URL: z.url({ protocol: /^wss$/ }).optional(),
    LIVEKIT_API_KEY: z.string().min(3).optional(),
    LIVEKIT_API_SECRET: secret(20).optional(),
    // Sent by the scheduled job that ends rang-out calls (POST /api/calls/sweep)
    SWEEP_SECRET: secret(32).optional(),
  })
  .superRefine((env, ctx) => {
    const require = (key: keyof typeof env, why: string) => {
      if (env[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message: why });
    };
    if (env.NODE_ENV === "production") {
      require("SESSION_SECRET", "required in production");
      require("SUPABASE_URL", "required in production");
      require("SUPABASE_SECRET_KEY", "required in production");
      require("LIVEKIT_URL", "required in production");
      require("LIVEKIT_API_KEY", "required in production");
      require("LIVEKIT_API_SECRET", "required in production");
      require("SWEEP_SECRET", "required in production");
    }
    if (env.SUPABASE_URL !== undefined) require("SUPABASE_SECRET_KEY", "set with SUPABASE_URL");
    if (env.SUPABASE_SECRET_KEY !== undefined)
      require("SUPABASE_URL", "set with SUPABASE_SECRET_KEY");
    const livekit = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"] as const;
    if (livekit.some((key) => env[key] !== undefined)) {
      for (const key of livekit) require(key, "set all three LiveKit values together");
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Trims values and drops blank ones, so `KEY=` or `KEY="   "` means "unset". */
function withoutEmpty(source: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(
    Object.entries(source)
      .map(([key, value]) => [key, value?.trim()] as const)
      .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
  );
}

/** Parses and validates the environment. Throws (without echoing values) when it is invalid. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(withoutEmpty(source));
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
