import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { createLogger } from "../lib/logger.js";
import type { AppEnv } from "./context.js";
import { errorHandler } from "./error-handler.js";
import { requireSecret } from "./secret-guard.js";

const SECRET = "a-secret-that-is-at-least-32-characters";

function app(secret: string | undefined) {
  const a = new Hono<AppEnv>();
  a.onError(errorHandler(createLogger({ level: "error", write: () => undefined })));
  a.post("/job", requireSecret("x-job-secret", secret), (c) => c.json({ ran: true }));
  return (value?: string) =>
    a.request("/job", { method: "POST", headers: value ? { "x-job-secret": value } : {} });
}

describe("secret guard", () => {
  it("lets the right secret through", async () => {
    expect((await app(SECRET)(SECRET)).status).toBe(200);
  });

  it("a missing or wrong secret is 401, whatever its length", async () => {
    const call = app(SECRET);
    expect((await call()).status).toBe(401);
    expect((await call("nope")).status).toBe(401);
    expect((await call(`${SECRET}x`)).status).toBe(401);
  });

  it("with no secret configured, nothing gets in (503)", async () => {
    expect((await app(undefined)(SECRET)).status).toBe(503);
  });
});
