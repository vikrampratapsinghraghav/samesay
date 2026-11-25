import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vitest";
import { createApp, type AppDeps } from "./app.js";
import { readinessReportSchema } from "./domain/readiness.js";
import { RateLimitedError } from "./errors/app-error.js";
import { errorEnvelopeSchema } from "./errors/envelope.js";
import { createLogger } from "./lib/logger.js";

function setup(overrides: Partial<AppDeps> = {}) {
  const logs: Record<string, unknown>[] = [];
  const logger = createLogger({
    level: "debug",
    write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
  });
  const app = createApp({
    logger,
    bodyLimitBytes: 1024,
    readinessProbes: [],
    readinessTimeoutMs: 50,
    ...overrides,
  });
  app.get("/test/boom", () => {
    throw new Error("secret internal detail");
  });
  app.get("/test/limited", () => {
    throw new RateLimitedError();
  });
  app.get("/test/unprocessable", () => {
    throw new HTTPException(422);
  });
  app.post("/test/echo", async (c) => c.json({ size: (await c.req.text()).length }));
  return { app, logs };
}

describe("app", () => {
  it("GET /api/health returns ok", async () => {
    const res = await setup().app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
  });

  it("GET /api/ready is 503 by default (no dependency confirmed)", async () => {
    const res = await setup().app.request("/api/ready");
    expect(res.status).toBe(503);
    expect(readinessReportSchema.parse(await res.json()).status).toBe("not_ready");
  });

  it("GET /api/ready is 200 when every probe passes", async () => {
    const readinessProbes = [{ name: "db", check: () => Promise.resolve({ ok: true }) }];
    const res = await setup({ readinessProbes }).app.request("/api/ready");
    expect(res.status).toBe(200);
    expect(readinessReportSchema.parse(await res.json())).toEqual({
      status: "ready",
      checks: { db: { ok: true } },
    });
  });

  it("unknown routes return the JSON error envelope", async () => {
    const res = await setup().app.request("/nope");
    expect(res.status).toBe(404);
    const body = errorEnvelopeSchema.parse(await res.json());
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toBe(res.headers.get("x-request-id"));
  });

  it("unknown errors return a generic 500 and are logged with the request id", async () => {
    const { app, logs } = setup();
    const res = await app.request("/test/boom");
    expect(res.status).toBe(500);
    const body = errorEnvelopeSchema.parse(await res.json());
    expect(body.error).toMatchObject({ code: "INTERNAL", message: "Something went wrong" });
    expect(JSON.stringify(body)).not.toContain("secret internal detail");
    expect(logs).toContainEqual(
      expect.objectContaining({ level: "error", requestId: body.error.requestId }),
    );
  });

  it("AppErrors keep their status and code", async () => {
    const res = await setup().app.request("/test/limited");
    expect(res.status).toBe(429);
    expect(errorEnvelopeSchema.parse(await res.json()).error.code).toBe("RATE_LIMITED");
  });

  it("keeps the status of any 4xx HTTPException and does not log it as an error", async () => {
    const { app, logs } = setup();
    const res = await app.request("/test/unprocessable");
    expect(res.status).toBe(422);
    expect(errorEnvelopeSchema.parse(await res.json()).error.code).toBe("REQUEST_FAILED");
    expect(logs.filter((l) => l.msg === "unhandled error")).toEqual([]);
  });

  it("rejects bodies over the limit with 413", async () => {
    const res = await setup().app.request("/test/echo", { method: "POST", body: "x".repeat(2048) });
    expect(res.status).toBe(413);
    expect(errorEnvelopeSchema.parse(await res.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  describe("middleware order", () => {
    it("adds request id and secure headers to error responses too", async () => {
      const res = await setup().app.request("/test/boom");
      expect(res.headers.get("x-request-id")).toBeTruthy();
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    });

    it("keeps a well-formed incoming request id and replaces a bad one", async () => {
      const { app } = setup();
      const good = await app.request("/api/health", { headers: { "x-request-id": "abc-123" } });
      expect(good.headers.get("x-request-id")).toBe("abc-123");
      const bad = await app.request("/api/health", { headers: { "x-request-id": "a b<c>" } });
      expect(bad.headers.get("x-request-id")).not.toBe("a b<c>");
    });

    it("logs one request line with the final status, after the error handler ran", async () => {
      const { app, logs } = setup();
      await app.request("/test/limited?token=abc");
      const line = logs.find((l) => l.msg === "request");
      expect(line).toMatchObject({ method: "GET", path: "/test/limited", status: 429 });
      expect(JSON.stringify(line)).not.toContain("token=abc");
    });
  });
});
