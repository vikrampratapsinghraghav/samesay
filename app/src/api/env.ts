import { z } from "zod";

const apiEnvSchema = z.object({
  /** Backend base URL, e.g. http://localhost:3000. Not needed while everything is mocked. */
  VITE_API_URL: z.url().optional(),
  /** mock: every endpoint answers from the in-app mock. live: every endpoint calls the backend. */
  VITE_API_MODE: z.enum(["mock", "live"]).default("mock"),
});

export type ApiEnv = {
  baseUrl: string | undefined;
  mode: "mock" | "live";
};

/** Reads the API settings or throws a message naming every bad var. */
export function readApiEnv(env: Record<string, unknown>): ApiEnv {
  const result = apiEnvSchema.safeParse(env);
  if (!result.success) {
    const vars = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`API is not configured: fix ${vars} in app/.env.local (see .env.example)`);
  }
  const { VITE_API_URL, VITE_API_MODE } = result.data;
  if (VITE_API_MODE === "live" && !VITE_API_URL) {
    throw new Error("API is not configured: VITE_API_MODE=live needs VITE_API_URL");
  }
  return { baseUrl: VITE_API_URL, mode: VITE_API_MODE };
}
