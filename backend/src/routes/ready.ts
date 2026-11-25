import { Hono } from "hono";
import { readinessReportSchema, type ReadinessReport } from "../domain/readiness.js";
import type { AppEnv } from "../middleware/context.js";

/** Readiness: 200 only when every dependency is confirmed, 503 otherwise. */
export function readyRoute(check: () => Promise<ReadinessReport>) {
  return new Hono<AppEnv>().get("/", async (c) => {
    const report = readinessReportSchema.parse(await check());
    c.header("Cache-Control", "no-store");
    return c.json(report, report.status === "ready" ? 200 : 503);
  });
}
