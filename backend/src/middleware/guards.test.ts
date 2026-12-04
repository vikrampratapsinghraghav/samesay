import { Hono } from "hono";
import { requestId } from "hono/request-id";
import { describe, expect, it } from "vitest";
import {
  denyAllVerifier,
  unavailableQuotaStore,
  type AuthVerifier,
  type QuotaStore,
} from "../domain/guards.js";
import type { Principal } from "../domain/principal.js";
import { errorEnvelopeSchema } from "../errors/envelope.js";
import { createLogger } from "../lib/logger.js";
import { requireAuth } from "./auth-guard.js";
import type { AppEnv } from "./context.js";
import { errorHandler } from "./error-handler.js";
import { requireQuota } from "./quota-guard.js";
import { trackSeen } from "./seen-tracker.js";
import { hiddenUnlessSignedIn, requireAdmin, requireSwitch } from "./switch-guard.js";

const user: Principal = { userId: "u1", kind: "user" };
const okVerifier: AuthVerifier = { verify: () => Promise.resolve(user) };
const allowAll: QuotaStore = { consume: () => Promise.resolve({ allowed: true, remaining: 9 }) };
const never = <T>() => new Promise<T>(() => undefined);
const TIMEOUT = 20;

function guarded(verifier: AuthVerifier, quota: QuotaStore = allowAll) {
  const app = new Hono<AppEnv>();
  app.use(requestId());
  app.onError(errorHandler(createLogger({ level: "error", write: () => undefined })));
  app.get(
    "/x",
    requireAuth(verifier, { timeoutMs: TIMEOUT }),
    requireQuota(quota, { cost: 1, timeoutMs: TIMEOUT }),
    (c) => c.json({ userId: c.get("principal")?.userId }),
  );
  app.get("/quota-only", requireQuota(allowAll, { cost: 1, timeoutMs: TIMEOUT }), (c) =>
    c.json({}),
  );
  return app;
}

async function call(app: Hono<AppEnv>, path = "/x", auth: string | null = "Bearer t0k3n") {
  const res = await app.request(path, auth === null ? {} : { headers: { authorization: auth } });
  const body: unknown = await res.json();
  return { status: res.status, body };
}

const codeOf = (body: unknown) => errorEnvelopeSchema.parse(body).error.code;

describe("requireAuth (fail closed)", () => {
  it("lets a verified principal through", async () => {
    const { status, body } = await call(guarded(okVerifier));
    expect(status).toBe(200);
    expect(body).toEqual({ userId: "u1" });
  });

  it.each([
    ["missing header", null],
    ["wrong scheme", "Basic abc"],
    ["empty token", "Bearer "],
    ["oversized token", `Bearer ${"a".repeat(5000)}`],
  ])("401 on %s", async (_name, auth) => {
    const { status, body } = await call(guarded(okVerifier), "/x", auth);
    expect(status).toBe(401);
    expect(codeOf(body)).toBe("UNAUTHORIZED");
  });

  it("accepts the bearer scheme in any case (RFC 7235)", async () => {
    expect((await call(guarded(okVerifier), "/x", "bearer t0k3n")).status).toBe(200);
  });

  it("denies by default with the deny-all verifier", async () => {
    expect((await call(guarded(denyAllVerifier))).status).toBe(401);
  });

  it("401 when the verifier rejects the token", async () => {
    expect((await call(guarded({ verify: () => Promise.resolve(null) }))).status).toBe(401);
  });

  it.each([
    ["throws", { verify: () => Promise.reject(new Error("down")) }],
    ["hangs past the timeout", { verify: () => never<Principal>() }],
    [
      "returns a malformed principal",
      { verify: () => Promise.resolve({ userId: "" } as Principal) },
    ],
  ])("503 when the verifier %s", async (_name, verifier: AuthVerifier) => {
    const { status, body } = await call(guarded(verifier));
    expect(status).toBe(503);
    expect(codeOf(body)).toBe("SERVICE_UNAVAILABLE");
  });
});

describe("requireQuota (fail closed)", () => {
  it("401 when no principal was set (guard used without requireAuth)", async () => {
    expect((await call(guarded(okVerifier), "/quota-only")).status).toBe(401);
  });

  it("429 when the quota is used up", async () => {
    const spent: QuotaStore = { consume: () => Promise.resolve({ allowed: false }) };
    const { status, body } = await call(guarded(okVerifier, spent));
    expect(status).toBe(429);
    expect(codeOf(body)).toBe("RATE_LIMITED");
  });

  it("denies by default with the unavailable store", async () => {
    expect((await call(guarded(okVerifier, unavailableQuotaStore))).status).toBe(503);
  });

  it.each([
    ["throws", { consume: () => Promise.reject(new Error("db down")) }],
    ["hangs past the timeout", { consume: () => never<never>() }],
    ["returns an ambiguous result", { consume: () => Promise.resolve({ allowed: "yes" }) }],
  ])("503 when the store %s", async (_name, store) => {
    expect((await call(guarded(okVerifier, store as unknown as QuotaStore))).status).toBe(503);
  });
});

describe("trackSeen", () => {
  it("reports the signed-in person, and nobody when the request isn't signed in", async () => {
    const seen: string[] = [];
    const app = new Hono<AppEnv>();
    app.onError(errorHandler(createLogger({ level: "error", write: () => undefined })));
    app.get(
      "/x",
      requireAuth(okVerifier, { timeoutMs: TIMEOUT }),
      trackSeen((id) => seen.push(id)),
      (c) => c.json({}),
    );
    app.get(
      "/open",
      trackSeen((id) => seen.push(id)),
      (c) => c.json({}),
    );
    expect((await call(app)).status).toBe(200);
    expect((await call(app, "/open", null)).status).toBe(200);
    expect(seen).toEqual(["u1"]);
  });
});

describe("requireSwitch and requireAdmin", () => {
  function switched(isOn: () => Promise<boolean>, admins: string[] = ["u1"]) {
    const app = new Hono<AppEnv>();
    app.use(requestId());
    app.onError(errorHandler(createLogger({ level: "error", write: () => undefined })));
    app.get("/feature", requireSwitch(isOn, "Calls are switched off"), (c) => c.json({}));
    app.get(
      "/admin",
      hiddenUnlessSignedIn(requireAuth(okVerifier, { timeoutMs: TIMEOUT })),
      requireAdmin((id) => Promise.resolve(admins.includes(id)), { timeoutMs: TIMEOUT }),
      (c) => c.json({}),
    );
    app.get(
      "/admin-down",
      requireAuth(okVerifier, { timeoutMs: TIMEOUT }),
      requireAdmin(() => Promise.reject(new Error("db down")), { timeoutMs: TIMEOUT }),
      (c) => c.json({}),
    );
    app.get(
      "/admin-slow",
      requireAuth(okVerifier, { timeoutMs: TIMEOUT }),
      requireAdmin(() => never<boolean>(), { timeoutMs: TIMEOUT }),
      (c) => c.json({}),
    );
    return app;
  }

  it("a switched-on feature passes; off is 503 with its message", async () => {
    expect(
      (
        await call(
          switched(() => Promise.resolve(true)),
          "/feature",
        )
      ).status,
    ).toBe(200);
    const off = await call(
      switched(() => Promise.resolve(false)),
      "/feature",
    );
    expect(off.status).toBe(503);
    expect(errorEnvelopeSchema.parse(off.body).error.message).toBe("Calls are switched off");
  });

  it("a switch that can't be read is not a pass", async () => {
    const res = await call(
      switched(() => Promise.reject(new Error("db down"))),
      "/feature",
    );
    expect(res.status).toBe(500);
  });

  it("admins pass; everyone else gets the plain 404", async () => {
    expect(
      (
        await call(
          switched(() => Promise.resolve(true)),
          "/admin",
        )
      ).status,
    ).toBe(200);
    const stranger = await call(
      switched(() => Promise.resolve(true), ["someone-else"]),
      "/admin",
    );
    expect(stranger.status).toBe(404);
    expect(codeOf(stranger.body)).toBe("NOT_FOUND");
  });

  it("signed out, the admin routes look like they don't exist (404, not 401)", async () => {
    const res = await call(
      switched(() => Promise.resolve(true)),
      "/admin",
      null,
    );
    expect(res.status).toBe(404);
    expect(codeOf(res.body)).toBe("NOT_FOUND");
  });

  it("an admin check that fails or hangs is 503, never a pass", async () => {
    const app = switched(() => Promise.resolve(true));
    expect((await call(app, "/admin-down")).status).toBe(503);
    expect((await call(app, "/admin-slow")).status).toBe(503);
  });
});
