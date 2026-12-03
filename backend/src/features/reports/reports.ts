import type { RateLimitStore } from "../../data/rate-limit-store.js";
import type { NewReport, ReportStore } from "../../data/report-store.js";
import { StoreRefusal } from "../../data/store-refusal.js";
import {
  NotFoundError,
  RateLimitedError,
  ValidationError,
  type AppError,
} from "../../errors/app-error.js";
import type { Logger } from "../../lib/logger.js";

/** Reports a person may file per day, so the review queue can't be flooded. */
const REPORTS_PER_DAY = 20;
const DAY_SECONDS = 24 * 60 * 60;

const REFUSALS: Partial<Record<StoreRefusal["code"], () => AppError>> = {
  SELF_REPORT: () => new ValidationError("You can't report yourself"),
  NO_PROFILE: () => new NotFoundError("Person not found"),
  NO_MESSAGE: () => new NotFoundError("Message not found"),
};

/** Reports about a person (and optionally one of their messages), kept for review. */
export function createReports({
  reports,
  budget,
  logger,
}: {
  reports: ReportStore;
  budget: Pick<RateLimitStore, "take">;
  logger?: Logger;
}) {
  return {
    async file(report: NewReport): Promise<string> {
      const left = await budget.take(`reports:${report.reporterId}`, REPORTS_PER_DAY, DAY_SECONDS);
      if (left < 0)
        throw new RateLimitedError("You've sent a lot of reports today. Try again tomorrow");
      const reportId = await reports.file(report).catch((err: unknown) => {
        const refusal = err instanceof StoreRefusal ? REFUSALS[err.code] : undefined;
        throw refusal ? refusal() : err;
      });
      logger?.info("report filed", { reportId, reason: report.reason });
      return reportId;
    },
  };
}

export type Reports = ReturnType<typeof createReports>;
