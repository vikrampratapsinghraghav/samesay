import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  GoneError,
  NotFoundError,
  RateLimitedError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
  toAppError,
} from "./app-error.js";

describe("AppError hierarchy", () => {
  it.each([
    [new ValidationError("bad"), 400, "VALIDATION_FAILED"],
    [new UnauthorizedError(), 401, "UNAUTHORIZED"],
    [new ForbiddenError(), 403, "FORBIDDEN"],
    [new NotFoundError(), 404, "NOT_FOUND"],
    [new ConflictError("changed"), 409, "CONFLICT"],
    [new GoneError("ended"), 410, "GONE"],
    [new RateLimitedError(), 429, "RATE_LIMITED"],
    [new ServiceUnavailableError(), 503, "SERVICE_UNAVAILABLE"],
  ] as const)("%o maps to %i %s", (err, status, code) => {
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(status);
    expect(err.code).toBe(code);
  });

  it("keeps validation details", () => {
    const err = new ValidationError("bad", [{ path: "name", message: "Required" }]);
    expect(err.details).toEqual([{ path: "name", message: "Required" }]);
  });
});

describe("toAppError", () => {
  it("returns AppErrors unchanged", () => {
    const err = new ForbiddenError();
    expect(toAppError(err)).toBe(err);
  });

  it("maps unknown errors to a generic 500 without leaking the message", () => {
    const err = toAppError(new Error("db password is hunter2"));
    expect(err.status).toBe(500);
    expect(err.code).toBe("INTERNAL");
    expect(err.message).not.toContain("hunter2");
  });

  it("maps non-Error throws to a generic 500", () => {
    expect(toAppError("boom").status).toBe(500);
  });
});
