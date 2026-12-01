import type { ContentfulStatusCode } from "hono/utils/http-status";

export interface ErrorDetail {
  path: string;
  message: string;
}

export type ErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "GONE"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "REQUEST_FAILED"
  | "INTERNAL";

/** Base for every error a client may see. `message` must be safe to show to users. */
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
    readonly details?: readonly ErrorDetail[],
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request", details?: readonly ErrorDetail[]) {
    super(400, "VALIDATION_FAILED", message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Sign in required") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Not allowed") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(404, "NOT_FOUND", message);
  }
}

/** The thing changed under you (e.g. another device answered first). */
export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "CONFLICT", message);
  }
}

/** The thing is finished for good (e.g. a call that ended or rang out). */
export class GoneError extends AppError {
  constructor(message: string) {
    super(410, "GONE", message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "Request body too large") {
    super(413, "PAYLOAD_TOO_LARGE", message);
  }
}

export class RateLimitedError extends AppError {
  constructor(message = "Too many requests, try again later") {
    super(429, "RATE_LIMITED", message);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Service unavailable, try again later", options?: ErrorOptions) {
    super(503, "SERVICE_UNAVAILABLE", message, undefined, options);
  }
}

class InternalError extends AppError {
  constructor(cause: unknown) {
    super(500, "INTERNAL", "Something went wrong", undefined, { cause });
  }
}

/** Anything that is not an AppError becomes a generic 500; the original stays in `cause` for logs only. */
export function toAppError(err: unknown): AppError {
  return err instanceof AppError ? err : new InternalError(err);
}
