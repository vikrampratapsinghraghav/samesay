import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { AppError, NotFoundError, toAppError, type ErrorCode } from "../errors/app-error.js";
import { toErrorEnvelope } from "../errors/envelope.js";
import type { Logger } from "../lib/logger.js";
import type { AppEnv } from "./context.js";

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  400: "VALIDATION_FAILED",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  413: "PAYLOAD_TOO_LARGE",
  429: "RATE_LIMITED",
  503: "SERVICE_UNAVAILABLE",
};

/** HTTPExceptions keep their status (4xx and 503) with our code and a generic message; others are 500. */
function normalize(err: unknown): AppError {
  if (err instanceof HTTPException) {
    const code = CODE_BY_STATUS[err.status] ?? (err.status < 500 ? "REQUEST_FAILED" : undefined);
    if (code) return new AppError(err.status, code, "Request failed", undefined, { cause: err });
  }
  return toAppError(err);
}

function respond(c: Context<AppEnv>, err: AppError) {
  return c.json(toErrorEnvelope(err, c.get("requestId")), err.status);
}

export function errorHandler(logger: Logger): ErrorHandler<AppEnv> {
  return (err, c) => {
    const appError = normalize(err);
    if (appError.status >= 500) {
      logger.error("unhandled error", { requestId: c.get("requestId"), err });
    }
    return respond(c, appError);
  };
}

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) => respond(c, new NotFoundError());
