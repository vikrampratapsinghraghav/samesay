import { z } from "zod";

// Hosting dashboards keep a PEM key on one line with \n escapes.
const pem = z
  .string()
  .transform((v) => v.replace(/\\n/g, "\n"))
  .pipe(z.string().regex(/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "must be a PEM private key"));

// An origin is scheme://host[:port] with nothing after it. Web apps use https; the iPhone app's
// web view is capacitor://localhost and Android's is https://localhost.
const ORIGIN = /^(https:\/\/[a-z0-9.-]+(:\d+)?|capacitor:\/\/localhost|http:\/\/localhost(:\d+)?)$/;
const origins = z
  .string()
  .default("")
  .transform((v) =>
    v
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  )
  .pipe(
    z.array(
      z.string().regex(ORIGIN, "https://host, capacitor://localhost or http://localhost:port"),
    ),
  );

const uuids = z
  .string()
  .default("")
  .transform((v) =>
    v
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.uuid()));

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
    // Comma-separated browser origins allowed to call the API (CORS). Empty: none.
    ALLOWED_ORIGINS: origins,
    // Comma-separated user ids allowed into /api/admin (kill switches, usage). Empty: nobody.
    ADMIN_USER_IDS: uuids,

    // Secrets: optional in development, required in production (see superRefine)
    SUPABASE_URL: z.url({ protocol: /^https$/ }).optional(),
    SUPABASE_SECRET_KEY: secret(20).optional(),
    LIVEKIT_URL: z.url({ protocol: /^wss$/ }).optional(),
    LIVEKIT_API_KEY: z.string().min(3).optional(),
    LIVEKIT_API_SECRET: secret(20).optional(),
    // Sent by the scheduled job that ends rang-out calls (POST /api/calls/sweep)
    SWEEP_SECRET: secret(32).optional(),
    // Lock-screen ringing. Without them calls ring only in open apps and browsers.
    APNS_KEY: pem.optional(),
    APNS_KEY_ID: z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
    APNS_TEAM_ID: z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional(),
    APNS_TOPIC: z
      .string()
      .regex(/^[A-Za-z0-9.-]+\.voip$/, "the app bundle id + .voip")
      .optional(),
    FCM_PROJECT_ID: z.string().min(1).optional(),
    FCM_CLIENT_EMAIL: z.email().optional(),
    FCM_PRIVATE_KEY: pem.optional(),
    // Chat translation. Without it, messages between languages arrive untranslated.
    ANTHROPIC_API_KEY: secret(20).optional(),
  })
  .superRefine((env, ctx) => {
    const require = (key: keyof typeof env, why: string) => {
      if (env[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message: why });
    };
    if (env.NODE_ENV === "production") {
      require("SUPABASE_URL", "required in production");
      require("SUPABASE_SECRET_KEY", "required in production");
      require("LIVEKIT_URL", "required in production");
      require("LIVEKIT_API_KEY", "required in production");
      require("LIVEKIT_API_SECRET", "required in production");
      require("SWEEP_SECRET", "required in production");
      if (env.ALLOWED_ORIGINS.some((o) => o.startsWith("http://"))) {
        ctx.addIssue({
          code: "custom",
          path: ["ALLOWED_ORIGINS"],
          message: "http://localhost is for development only",
        });
      }
    }
    if (env.SUPABASE_URL !== undefined) require("SUPABASE_SECRET_KEY", "set with SUPABASE_URL");
    if (env.SUPABASE_SECRET_KEY !== undefined)
      require("SUPABASE_URL", "set with SUPABASE_SECRET_KEY");
    const together = (keys: readonly (keyof typeof env)[], what: string) => {
      if (keys.some((key) => env[key] !== undefined)) {
        for (const key of keys) require(key, `set all ${what} values together`);
      }
    };
    together(["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"], "LiveKit");
    together(["APNS_KEY", "APNS_KEY_ID", "APNS_TEAM_ID", "APNS_TOPIC"], "Apple push");
    together(["FCM_PROJECT_ID", "FCM_CLIENT_EMAIL", "FCM_PRIVATE_KEY"], "FCM");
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
