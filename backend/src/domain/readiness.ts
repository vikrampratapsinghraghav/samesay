import { z } from "zod";

export const checkResultSchema = z.strictObject({
  ok: z.boolean(),
  detail: z.string().optional(),
});

export type CheckResult = z.infer<typeof checkResultSchema>;

/** One dependency the app needs before it can serve traffic. Rejecting counts as failed. */
export interface DependencyProbe {
  name: string;
  check(): Promise<CheckResult>;
}

/** Response body of /api/ready. */
export const readinessReportSchema = z.strictObject({
  status: z.enum(["ready", "not_ready"]),
  checks: z.record(z.string(), checkResultSchema),
});

export type ReadinessReport = z.infer<typeof readinessReportSchema>;
