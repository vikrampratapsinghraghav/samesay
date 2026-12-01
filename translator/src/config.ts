import { z } from "zod";

/** The name the backend dispatches; only calls that ask for it get this translator. */
export const AGENT_NAME = "samesay-translator";

const envSchema = z.object({
  ELEVENLABS_API_KEY: z.string().min(20),
  ANTHROPIC_API_KEY: z.string().min(20),
  // Read by the LiveKit agents framework itself to register with LiveKit Cloud.
  LIVEKIT_URL: z.url({ protocol: /^wss$/ }),
  LIVEKIT_API_KEY: z.string().min(3),
  LIVEKIT_API_SECRET: z.string().min(20),
});

export type TranslatorEnv = z.infer<typeof envSchema>;

/** Validates the environment; throws (without echoing values) when something is missing. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): TranslatorEnv {
  // `KEY=` or `KEY="  "` means unset, as in the backend.
  const present = Object.fromEntries(
    Object.entries(source)
      .map(([key, value]) => [key, value?.trim()] as const)
      .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
  );
  const parsed = envSchema.safeParse(present);
  if (!parsed.success) throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}
