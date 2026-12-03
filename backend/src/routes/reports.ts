import { reportReasonSchema } from "@samesay/contracts";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { Reports } from "../features/reports/reports.js";
import type { AppEnv } from "../middleware/context.js";
import { body, me } from "./request.js";

export interface ReportsRouteDeps extends Reports {
  auth: MiddlewareHandler<AppEnv>;
  /** Per-person request limit; runs after `auth`. */
  limit: MiddlewareHandler<AppEnv>;
}

const reportSchema = z.strictObject({
  userId: z.uuid(),
  messageId: z.uuid().optional(),
  reason: reportReasonSchema,
  note: z.string().trim().max(500, "at most 500 characters").optional(),
});

/** /api/reports: report a person (and optionally one of their messages) for review. */
export function reportsRoute(deps: ReportsRouteDeps) {
  return new Hono<AppEnv>()
    .use(deps.auth)
    .use(deps.limit)
    .post("/", async (c) => {
      const { userId, messageId, reason, note } = await body(c, reportSchema);
      const reportId = await deps.file({
        reporterId: me(c),
        reportedId: userId,
        reason,
        ...(messageId ? { messageId } : {}),
        ...(note ? { note } : {}),
      });
      return c.json({ reportId }, 201);
    });
}
