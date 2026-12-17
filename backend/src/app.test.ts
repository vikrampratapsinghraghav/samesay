import {
  adminAuditSchema,
  adminUsageSchema,
  featuresSchema,
  type Features,
  blockedPeopleSchema,
  reportFiledSchema,
  meSchema,
  myVoiceSchema,
  usernameAvailabilitySchema,
  publicCallSchema,
  publicConversationSchema,
  publicMessageSchema,
  publicPersonSchema,
  timelineItemSchema,
} from "@samesay/contracts";
import { HTTPException } from "hono/http-exception";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp, type AppDeps } from "./app.js";
import { readinessReportSchema } from "./domain/readiness.js";
import { RateLimitedError, ServiceUnavailableError } from "./errors/app-error.js";
import { errorEnvelopeSchema } from "./errors/envelope.js";
import type { AuthVerifier } from "./domain/guards.js";
import { createCalls } from "./features/calls/create-calls.js";
import { createMemoryCallStore } from "./data/memory-call-store.js";
import { createMemoryChatStores } from "./data/memory-chat-stores.js";
import { realtimeOnlyRinger } from "./domain/ringer.js";
import { createPeopleSearch } from "./features/people-search/people-search.js";
import { createChats } from "./features/conversations/create-chats.js";
import { createDevices } from "./features/devices/devices.js";
import { createBlocks } from "./features/blocks/blocks.js";
import { createReports } from "./features/reports/reports.js";
import { createMemoryBlockStore } from "./data/memory-block-store.js";
import { createAccount } from "./features/account/account.js";
import type { Account, AccountStore } from "./data/account-store.js";
import { StoreRefusal } from "./data/store-refusal.js";
import { createLogger } from "./lib/logger.js";
import { requireAuth } from "./middleware/auth-guard.js";
import { requireQuota } from "./middleware/quota-guard.js";
import { hiddenUnlessSignedIn, requireAdmin, requireSwitch } from "./middleware/switch-guard.js";
import { createKillSwitches } from "./features/kill-switches/kill-switches.js";
import { createAdmin } from "./features/admin/admin.js";
import type { AuditEntry } from "./data/admin-store.js";
import type { QuotaStore } from "./domain/guards.js";
import type { VoiceAttempt, VoiceStore } from "./data/voice-store.js";
import { createVoice } from "./features/voice/voice.js";

const allowAll: QuotaStore = { consume: () => Promise.resolve({ allowed: true, remaining: 99 }) };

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
    allowedOrigins: [],
    ...overrides,
  });
  app.get("/test/boom", () => {
    throw new Error("secret internal detail");
  });
  app.get("/test/logs", (c) => {
    logger.info("inside a handler");
    return c.text("ok");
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

  it("CORS: only listed origins may call the API from a browser", async () => {
    const { app } = setup({
      allowedOrigins: ["https://app.samesay.example", "capacitor://localhost"],
    });
    const preflight = await app.request("/api/health", {
      method: "OPTIONS",
      headers: {
        origin: "capacitor://localhost",
        "access-control-request-method": "POST",
        "access-control-request-headers": "authorization, content-type",
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
    expect(preflight.headers.get("access-control-allow-headers")).toMatch(/authorization/i);

    const other = await app.request("/api/health", { headers: { origin: "https://evil.example" } });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("CORS: with no origins configured, browsers on other sites get no access", async () => {
    const res = await setup().app.request("/api/health", {
      headers: { origin: "https://app.samesay.example" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("log lines written while handling a request carry its request id", async () => {
    const { app, logs } = setup();
    await app.request("/test/logs", { headers: { "x-request-id": "req-12345" } });
    expect(logs.find((l) => l["msg"] === "inside a handler")).toMatchObject({
      requestId: "req-12345",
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

describe("call API (/api/calls)", () => {
  const A = "aaaaaaaa-0000-4000-8000-000000000001";
  const B = "bbbbbbbb-0000-4000-8000-000000000002";
  const Z = "ffffffff-0000-4000-8000-000000000009";
  const CONV = "cccccccc-0000-4000-8000-000000000003";
  const SWEEP = "sweep-secret-that-is-at-least-32-chars";

  function callApi(quota: QuotaStore = allowAll, callsEnabled = true) {
    // For the test only: the bearer token is the user id.
    const verifier: AuthVerifier = {
      verify: (token) =>
        Promise.resolve([A, B, Z].includes(token) ? { userId: token, kind: "user" } : null),
    };
    const now = () => new Date();
    const calls = createCalls({
      store: createMemoryCallStore({ members: { [CONV]: [A, B] }, now }),
      people: (ids) =>
        Promise.resolve(
          ids.map((id) => ({
            id,
            name: id === A ? "Vikram" : "Anna",
            username: "u",
            lang: "en",
            lastSeenAt: null,
          })),
        ),
      ringer: realtimeOnlyRinger,
      now,
      tokens: { forCall: () => Promise.resolve({ token: "lk", url: "wss://lk" }) },
    });
    const { app } = setup({
      calls: {
        ...calls,
        auth: requireAuth(verifier, { timeoutMs: 100 }),
        limit: requireQuota(quota, { cost: 1, timeoutMs: 100 }),
        callsOn: requireSwitch(() => Promise.resolve(callsEnabled), "Calls are switched off"),
        sweepSecret: SWEEP,
      },
    });
    return (
      as: string | null,
      method: string,
      path: string,
      json?: unknown,
      headers: Record<string, string> = {},
    ) =>
      app.request(`/api/calls${path}`, {
        method,
        headers: {
          ...headers,
          ...(as ? { authorization: `Bearer ${as}` } : {}),
          ...(json === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(json === undefined ? {} : { body: JSON.stringify(json) }),
      });
  }

  async function startCall(api: ReturnType<typeof callApi>) {
    const res = await api(A, "POST", "", { conversationId: CONV, type: "audio" });
    return { res, id: ((await res.json()) as { call: { id: string } }).call.id };
  }

  it("calls switched off: starting is 503, the rest still works", async () => {
    const res = await callApi(allowAll, false)(A, "POST", "", {
      conversationId: CONV,
      type: "audio",
    });
    expect(res.status).toBe(503);
    expect(errorEnvelopeSchema.parse(await res.json()).error.message).toBe(
      "Calls are switched off",
    );
    expect((await callApi(allowAll, false)(A, "GET", "")).status).toBe(200);
  });

  it("needs sign-in", async () => {
    const res = await callApi()(null, "POST", "", { conversationId: CONV, type: "audio" });
    expect(res.status).toBe(401);
    expect(errorEnvelopeSchema.safeParse(await res.json()).success).toBe(true);
  });

  it("decline takes the declining phone, and still works without one (older apps)", async () => {
    const api = callApi();
    const first = await startCall(api);
    const declined = await api(B, "POST", `/${first.id}/decline`, { device: "iphone" });
    expect(await declined.json()).toMatchObject({ call: { state: "declined" } });
    const second = await startCall(api);
    const bare = await api(B, "POST", `/${second.id}/decline`);
    expect(await bare.json()).toMatchObject({ call: { state: "declined" } });
  });

  it("start → 201 ringing; answer → accepted; join → token; end → ended", async () => {
    const api = callApi();
    const { res, id } = await startCall(api);
    expect(res.status).toBe(201);

    const answered = await api(B, "POST", `/${id}/answer`, { device: "iphone" });
    expect(await answered.json()).toMatchObject({ call: { state: "accepted" } });

    const joined = await api(B, "POST", `/${id}/join`);
    expect(joined.headers.get("cache-control")).toBe("no-store");
    expect(await joined.json()).toEqual({ token: "lk", url: "wss://lk" });

    const ended = await api(A, "POST", `/${id}/end`);
    expect(await ended.json()).toMatchObject({ call: { state: "ended" } });
  });

  it("a second answer is 409 CONFLICT; anything after the end is 410 GONE", async () => {
    const api = callApi();
    const { id } = await startCall(api);
    await api(B, "POST", `/${id}/answer`, { device: "iphone" });
    const again = await api(B, "POST", `/${id}/answer`, { device: "ipad" });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: { code: "CONFLICT" } });

    await api(A, "POST", `/${id}/end`);
    const late = await api(B, "POST", `/${id}/end`);
    expect(late.status).toBe(410);
    expect(await late.json()).toMatchObject({ error: { code: "GONE" } });
  });

  it("calling back while they're calling you is 200 with the same call, not a new one", async () => {
    const api = callApi();
    const first = await api(A, "POST", "", { conversationId: CONV, type: "audio" });
    expect(first.status).toBe(201);
    const back = await api(B, "POST", "", { conversationId: CONV, type: "audio" });
    expect(back.status).toBe(200);
    const id = (r: unknown) => z.object({ call: publicCallSchema }).parse(r).call.id;
    expect(id(await back.json())).toBe(id(await first.json()));
  });

  it("GET /api/calls is the call history: each call with the other person, newest first", async () => {
    const api = callApi();
    await api(A, "POST", "", { conversationId: CONV, type: "video" });
    const res = await api(B, "GET", "?limit=10");
    expect(res.status).toBe(200);
    const { items } = z
      .object({
        items: z.array(z.object({ call: publicCallSchema, other: publicPersonSchema.partial() })),
      })
      .parse(await res.json());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      call: { callerId: A, calleeId: B },
      other: { id: A, name: "Vikram" },
    });
    expect((await api(B, "GET", "?limit=500")).status).toBe(400);
    expect((await api(null, "GET", "")).status).toBe(401);
  });

  it("a stranger gets 404 for a real call, same as for a made-up one", async () => {
    const api = callApi();
    const { id } = await startCall(api);
    expect((await api(Z, "GET", `/${id}`)).status).toBe(404);
    expect((await api(Z, "GET", "/not-a-uuid")).status).toBe(404);
    expect((await api(A, "GET", `/${Z}`)).status).toBe(404);
  });

  it("calling someone you don't chat with is 403", async () => {
    const res = await callApi()(Z, "POST", "", { conversationId: CONV, type: "audio" });
    expect(res.status).toBe(403);
  });

  it("bad bodies are 400 with details", async () => {
    const api = callApi();
    const bad = await api(A, "POST", "", { conversationId: "x", type: "fax" });
    expect(bad.status).toBe(400);
    const json = errorEnvelopeSchema.parse(await bad.json());
    expect(json.error.details?.map((d) => d.path).sort()).toEqual(["conversationId", "type"]);

    const { id } = await startCall(api);
    expect((await api(B, "POST", `/${id}/answer`, {})).status).toBe(400);
    expect((await api(B, "POST", `/${id}/answer`, { device: "<script>" })).status).toBe(400);
  });

  it("over the per-person limit is 429 RATE_LIMITED", async () => {
    const api = callApi({ consume: () => Promise.resolve({ allowed: false }) });
    const res = await api(A, "POST", "", { conversationId: CONV, type: "audio" });
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });

  it("the sweep needs its secret, not a sign-in", async () => {
    const api = callApi();
    expect((await api(null, "POST", "/sweep")).status).toBe(401);
    const wrong = await api(null, "POST", "/sweep", undefined, { "x-sweep-secret": "nope" });
    expect(wrong.status).toBe(401);
    const ok = await api(null, "POST", "/sweep", undefined, { "x-sweep-secret": SWEEP });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ expired: 0, failed: 0 });
  });
});

describe("device registration (/api/devices)", () => {
  const U = "aaaaaaaa-0000-4000-8000-000000000001";

  function deviceApi() {
    const calls: { op: string; args: unknown }[] = [];
    const devices = createDevices({
      store: {
        register: (d) => {
          calls.push({ op: "register", args: d });
          return Promise.resolve();
        },
        remove: (userId, token) => {
          calls.push({ op: "remove", args: { userId, token } });
          return Promise.resolve();
        },
        forUser: () => Promise.resolve([]),
        drop: () => Promise.resolve(),
      },
    });
    const verifier: AuthVerifier = {
      verify: (t) => Promise.resolve(t === U ? { userId: U, kind: "user" } : null),
    };
    const { app } = setup({
      devices: {
        ...devices,
        auth: requireAuth(verifier, { timeoutMs: 100 }),
        limit: requireQuota(allowAll, { cost: 1, timeoutMs: 100 }),
      },
    });
    const send = (as: string | null, method: string, json: unknown) =>
      app.request("/api/devices", {
        method,
        headers: {
          "content-type": "application/json",
          ...(as ? { authorization: `Bearer ${as}` } : {}),
        },
        body: JSON.stringify(json),
      });
    return { send, calls };
  }

  const PHONE = {
    token: "a".repeat(64),
    deviceId: "iphone-15",
    platform: "ios",
    environment: "production",
  };

  it("a signed-in phone registers (204) and it's saved for that person", async () => {
    const { send, calls } = deviceApi();
    expect((await send(U, "POST", PHONE)).status).toBe(204);
    expect(calls[0]).toMatchObject({ op: "register", args: { userId: U, kind: "voip" } });
  });

  it("an iPhone registers its notification token for messages", async () => {
    const { send, calls } = deviceApi();
    expect((await send(U, "POST", { ...PHONE, purpose: "messages" })).status).toBe(204);
    expect(calls[0]).toMatchObject({ op: "register", args: { kind: "apns" } });
    expect((await send(U, "POST", { ...PHONE, purpose: "texts" })).status).toBe(400);
  });

  it("sign-out forgets the token (204)", async () => {
    const { send, calls } = deviceApi();
    expect((await send(U, "DELETE", { token: PHONE.token })).status).toBe(204);
    expect(calls[0]).toEqual({ op: "remove", args: { userId: U, token: PHONE.token } });
  });

  it("needs sign-in and a real-looking token", async () => {
    const { send } = deviceApi();
    expect((await send(null, "POST", PHONE)).status).toBe(401);
    expect((await send(U, "POST", { ...PHONE, token: "short" })).status).toBe(400);
    expect((await send(U, "POST", { ...PHONE, platform: "windows" })).status).toBe(400);
  });
});

describe("LiveKit webhook (/api/livekit/webhook)", () => {
  it("signed events are accepted; unsigned ones get 401", async () => {
    const seen: string[] = [];
    const { app } = setup({
      livekitEvents: (body, auth) => {
        seen.push(body);
        return Promise.resolve(auth === "good" ? "ok" : "unsigned");
      },
    });
    const ok = await app.request("/api/livekit/webhook", {
      method: "POST",
      headers: { authorization: "good", "content-type": "application/webhook+json" },
      body: '{"event":"room_finished"}',
    });
    expect(ok.status).toBe(200);
    expect(seen).toEqual(['{"event":"room_finished"}']);
    const bad = await app.request("/api/livekit/webhook", { method: "POST", body: "{}" });
    expect(bad.status).toBe(401);
  });
});

describe("people and chats (/api/people, /api/conversations)", () => {
  const VIKRAM = {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    name: "Vikram",
    username: "vikram",
    lang: "en",
    lastSeenAt: null,
  };
  const ANNA = {
    id: "bbbbbbbb-0000-4000-8000-000000000002",
    name: "Anna",
    username: "anna",
    lang: "uz",
    lastSeenAt: null,
    phone: "+998901234567",
  };
  const EVE = {
    id: "eeeeeeee-0000-4000-8000-000000000005",
    name: "Eve",
    username: "eve",
    lang: "en",
    lastSeenAt: null,
  };
  const CLIENT = "cccccccc-0000-4000-8000-000000000003";

  function chatApi({ searchAllowed = true }: { searchAllowed?: boolean } = {}) {
    // For the test only: the bearer token is the user id.
    const verifier: AuthVerifier = {
      verify: (token) =>
        Promise.resolve(
          [VIKRAM.id, ANNA.id, EVE.id].includes(token) ? { userId: token, kind: "user" } : null,
        ),
    };
    const now = () => new Date();
    const blockStore = createMemoryBlockStore({ people: [VIKRAM.id, ANNA.id, EVE.id] });
    const stores = createMemoryChatStores({
      people: [VIKRAM, ANNA, EVE],
      now,
      canContact: blockStore.canContact,
    });
    const chats = createChats({
      ...stores,
      calls: createMemoryCallStore({ members: {}, now }),
      blocks: blockStore,
      budget: { take: (_key, max) => Promise.resolve(max) },
      translator: { translate: ({ text }) => Promise.resolve(`uz:${text}`) },
      now,
    });
    const auth = requireAuth(verifier, { timeoutMs: 100 });
    const limit = requireQuota(allowAll, { cost: 1, timeoutMs: 100 });
    const { app } = setup({
      bodyLimitBytes: 64 * 1024,
      people: {
        findPerson: chats.findPerson,
        findPersonByPhone: chats.findPersonByPhone,
        searchPeople: createPeopleSearch({ profiles: stores.profiles }),
        auth,
        limit,
        lookupLimit: limit,
        searchLimit: searchAllowed
          ? limit
          : requireQuota(
              { consume: () => Promise.resolve({ allowed: false }) },
              { cost: 1, timeoutMs: 100 },
            ),
      },
      conversations: {
        ...chats,
        auth,
        limit,
        translationOn: requireSwitch(() => Promise.resolve(true), "Translation is switched off"),
      },
      blocks: { ...createBlocks({ blocks: blockStore, profiles: stores.profiles }), auth, limit },
      reports: {
        ...createReports({
          reports: {
            file: (r) =>
              r.reportedId === EVE.id || r.reportedId === ANNA.id
                ? Promise.resolve("dddddddd-0000-4000-8000-000000000004")
                : Promise.reject(new StoreRefusal("NO_PROFILE")),
          },
          budget: { take: (_key, max) => Promise.resolve(max) },
        }),
        auth,
        limit,
      },
    });
    return (as: string | null, method: string, path: string, json?: unknown) =>
      app.request(path, {
        method,
        headers: {
          ...(as ? { authorization: `Bearer ${as}` } : {}),
          ...(json === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(json === undefined ? {} : { body: JSON.stringify(json) }),
      });
  }

  async function openChat(api: ReturnType<typeof chatApi>): Promise<string> {
    const res = await api(VIKRAM.id, "POST", "/api/conversations", { username: "anna" });
    expect(res.status).toBe(200);
    return z.object({ conversationId: z.uuid() }).parse(await res.json()).conversationId;
  }

  it("every route needs sign-in", async () => {
    const api = chatApi();
    expect((await api(null, "GET", "/api/people/anna")).status).toBe(401);
    expect((await api(null, "GET", "/api/conversations")).status).toBe(401);
  });

  it("finds a person by username, without anything private", async () => {
    const api = chatApi();
    const res = await api(VIKRAM.id, "GET", "/api/people/Anna");
    expect(await res.json()).toEqual({ person: publicPersonSchema.parse(ANNA) });
    expect((await api(VIKRAM.id, "GET", "/api/people/nobody")).status).toBe(404);
    expect((await api(VIKRAM.id, "GET", "/api/people/no%20pe")).status).toBe(404);
  });

  it("finds a person by full phone number, never sending the number back", async () => {
    const api = chatApi();
    const res = await api(VIKRAM.id, "POST", "/api/people/lookup", { phone: "+998901234567" });
    const json = (await res.json()) as { person: Record<string, unknown> };
    expect(json.person).toEqual(publicPersonSchema.parse(ANNA));
    expect(JSON.stringify(json)).not.toContain("998901234567");
    const nobody = await api(VIKRAM.id, "POST", "/api/people/lookup", { phone: "+998900000000" });
    expect(nobody.status).toBe(404);
    expect(
      (await api(VIKRAM.id, "POST", "/api/people/lookup", { phone: "901234567" })).status,
    ).toBe(400);
    expect((await api(null, "POST", "/api/people/lookup", { phone: "+998901234567" })).status).toBe(
      401,
    );
  });

  it("searches people by name or username, never by phone", async () => {
    const api = chatApi();
    const res = await api(VIKRAM.id, "GET", "/api/people/search?q=ann");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { people: unknown[] };
    expect(json.people).toEqual([publicPersonSchema.parse(ANNA)]);
    expect(JSON.stringify(json)).not.toContain("998901234567");
    expect((await api(VIKRAM.id, "GET", "/api/people/search?q=an")).status).toBe(400);
    expect((await api(VIKRAM.id, "GET", "/api/people/search?q=%2B998901")).status).toBe(400);
    expect((await api(VIKRAM.id, "GET", "/api/people/search?q=vik")).status).toBe(200);
    const self = (await (await api(VIKRAM.id, "GET", "/api/people/search?q=vik")).json()) as {
      people: unknown[];
    };
    expect(self.people).toEqual([]);
    expect((await api(null, "GET", "/api/people/search?q=ann")).status).toBe(401);
  });

  it("search hides people blocked either way", async () => {
    const api = chatApi();
    expect((await api(ANNA.id, "POST", "/api/blocks", { userId: VIKRAM.id })).status).toBe(204);
    expect((await api(VIKRAM.id, "POST", "/api/blocks", { userId: EVE.id })).status).toBe(204);
    for (const q of ["ann", "eve"]) {
      const res = await api(VIKRAM.id, "GET", `/api/people/search?q=${q}`);
      expect(await res.json()).toEqual({ people: [] });
    }
  });

  it("search is rate limited", async () => {
    const api = chatApi({ searchAllowed: false });
    const res = await api(VIKRAM.id, "GET", "/api/people/search?q=ann");
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });

  it("without ?q= the search path is the person whose username is search", async () => {
    const api = chatApi();
    expect((await api(VIKRAM.id, "GET", "/api/people/search")).status).toBe(404);
  });

  it("someone who blocked you can't be found by phone either", async () => {
    const api = chatApi();
    expect((await api(ANNA.id, "POST", "/api/blocks", { userId: VIKRAM.id })).status).toBe(204);
    const res = await api(VIKRAM.id, "POST", "/api/people/lookup", { phone: "+998901234567" });
    expect(res.status).toBe(404);
  });

  it("send, list and read: the reader sees the translation and the unread count", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const sent = await api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages`, {
      text: "See you at 7",
      clientId: CLIENT,
    });
    expect(sent.status).toBe(201);
    const { message } = z.object({ message: publicMessageSchema }).parse(await sent.json());
    expect(message).toMatchObject({ translation: "uz:See you at 7", translationStatus: "done" });

    const list = z
      .object({ conversations: z.array(publicConversationSchema) })
      .parse(await (await api(ANNA.id, "GET", "/api/conversations")).json());
    expect(list.conversations[0]).toMatchObject({
      id: chat,
      unread: 1,
      other: { username: "vikram" },
    });

    const read = await api(ANNA.id, "POST", `/api/conversations/${chat}/read`, {
      upTo: new Date().toISOString(),
    });
    expect(read.status).toBe(204);
    const after = z
      .object({ conversations: z.array(publicConversationSchema) })
      .parse(await (await api(ANNA.id, "GET", "/api/conversations")).json());
    expect(after.conversations[0]?.unread).toBe(0);
  });

  it("a resend with the same clientId returns the first message (200), never a second one", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const send = () =>
      api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages`, {
        text: "Hi",
        clientId: CLIENT,
      });
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(200);
    const page = z
      .object({ items: z.array(timelineItemSchema) })
      .parse(await (await api(ANNA.id, "GET", `/api/conversations/${chat}/messages`)).json());
    expect(page.items).toHaveLength(1);
  });

  it("messages are 1 to 2,000 characters", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const send = (text: string) =>
      api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages`, { text, clientId: CLIENT });
    expect((await send("x".repeat(2001))).status).toBe(400);
    expect((await send("   ")).status).toBe(400);
    expect((await send("x".repeat(2000))).status).toBe(201);
  });

  it("a stranger gets 404 on every chat route", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const base = `/api/conversations/${chat}`;
    const upTo = { upTo: new Date().toISOString() };
    expect((await api(EVE.id, "GET", `${base}/messages`)).status).toBe(404);
    expect(
      (await api(EVE.id, "POST", `${base}/messages`, { text: "Hi", clientId: CLIENT })).status,
    ).toBe(404);
    expect((await api(EVE.id, "POST", `${base}/delivered`, upTo)).status).toBe(404);
    expect((await api(EVE.id, "POST", `${base}/read`, upTo)).status).toBe(404);
    expect((await api(EVE.id, "GET", "/api/conversations/not-a-uuid/messages")).status).toBe(404);
  });

  it("a bad page query is 400", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const at = new Date().toISOString();
    const res = await api(
      VIKRAM.id,
      "GET",
      `/api/conversations/${chat}/messages?before=${at}&after=${at}`,
    );
    expect(res.status).toBe(400);
    expect(
      (await api(VIKRAM.id, "GET", `/api/conversations/${chat}/messages?limit=500`)).status,
    ).toBe(400);
  });

  it("blocking: list, then the blocked person can't message, find or open a chat with you", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    expect((await api(VIKRAM.id, "POST", "/api/blocks", { userId: ANNA.id })).status).toBe(204);
    const list = blockedPeopleSchema.parse(
      await (await api(VIKRAM.id, "GET", "/api/blocks")).json(),
    );
    expect(list.people.map((p) => p.username)).toEqual(["anna"]);

    const sent = await api(ANNA.id, "POST", `/api/conversations/${chat}/messages`, {
      text: "Hi",
      clientId: CLIENT,
    });
    expect(sent.status).toBe(403);
    expect(errorEnvelopeSchema.parse(await sent.json()).error.message).toBe(
      "You can't message this person",
    );
    expect((await api(ANNA.id, "GET", "/api/people/vikram")).status).toBe(404);
    expect(
      (
        await api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages`, {
          text: "Hi",
          clientId: CLIENT,
        })
      ).status,
    ).toBe(403);

    expect((await api(VIKRAM.id, "DELETE", `/api/blocks/${ANNA.id}`)).status).toBe(204);
    expect(
      (
        await api(ANNA.id, "POST", `/api/conversations/${chat}/messages`, {
          text: "Hi",
          clientId: CLIENT,
        })
      ).status,
    ).toBe(201);
  });

  it("blocking: yourself 400, unknown 404, bad ids 400/404", async () => {
    const api = chatApi();
    expect((await api(VIKRAM.id, "POST", "/api/blocks", { userId: VIKRAM.id })).status).toBe(400);
    expect(
      (
        await api(VIKRAM.id, "POST", "/api/blocks", {
          userId: "ffffffff-0000-4000-8000-000000000009",
        })
      ).status,
    ).toBe(404);
    expect((await api(VIKRAM.id, "POST", "/api/blocks", { userId: "nope" })).status).toBe(400);
    expect((await api(VIKRAM.id, "DELETE", "/api/blocks/nope")).status).toBe(404);
    expect((await api(null, "GET", "/api/blocks")).status).toBe(401);
  });

  it("reports: 201 with an id; bad reason or long note 400; unknown person 404", async () => {
    const api = chatApi();
    const res = await api(VIKRAM.id, "POST", "/api/reports", {
      userId: EVE.id,
      reason: "spam",
      note: "sells things",
    });
    expect(res.status).toBe(201);
    expect(reportFiledSchema.parse(await res.json()).reportId).toBeTruthy();
    expect(
      (await api(VIKRAM.id, "POST", "/api/reports", { userId: EVE.id, reason: "rude" })).status,
    ).toBe(400);
    expect(
      (
        await api(VIKRAM.id, "POST", "/api/reports", {
          userId: EVE.id,
          reason: "other",
          note: "x".repeat(501),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await api(VIKRAM.id, "POST", "/api/reports", {
          userId: "ffffffff-0000-4000-8000-000000000009",
          reason: "other",
        })
      ).status,
    ).toBe(404);
  });

  it("retry: only the sender, only in their chat; a translated message comes back as it is", async () => {
    const api = chatApi();
    const chat = await openChat(api);
    const sent = await api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages`, {
      text: "Hi",
      clientId: CLIENT,
    });
    const { message } = z.object({ message: publicMessageSchema }).parse(await sent.json());
    const path = `/api/conversations/${chat}/messages/${message.id}/retry`;
    const again = await api(VIKRAM.id, "POST", path);
    expect(again.status).toBe(200);
    expect(z.object({ message: publicMessageSchema }).parse(await again.json()).message.id).toBe(
      message.id,
    );
    expect((await api(ANNA.id, "POST", path)).status).toBe(404);
    expect((await api(EVE.id, "POST", path)).status).toBe(404);
    expect(
      (await api(VIKRAM.id, "POST", `/api/conversations/${chat}/messages/nope/retry`)).status,
    ).toBe(404);
  });

  it("nobody can open a chat with themselves", async () => {
    const res = await chatApi()(VIKRAM.id, "POST", "/api/conversations", { username: "vikram" });
    expect(res.status).toBe(400);
  });
});

describe("your account (/api/me, /api/usernames)", () => {
  const ME = "aaaaaaaa-0000-4000-8000-000000000001";
  const ANNA = "bbbbbbbb-0000-4000-8000-000000000002";

  function accountApi() {
    const people = new Map<string, Account>(
      [ME, ANNA].map((id, i) => [
        id,
        {
          id,
          name: i === 0 ? "Vikram" : "Anna",
          username: i === 0 ? "u0123456789abcdef0123456789abc" : "anna",
          lang: "en",
          isGuest: false,
          hasVoice: false,
          phone: i === 0 ? "+998901234567" : null,
          usernameChangedAt: null,
        },
      ]),
    );
    const store: AccountStore = {
      me: (id) => Promise.resolve(people.get(id) ?? null),
      update: (id, { name, lang }) => {
        const p = people.get(id);
        if (p) people.set(id, { ...p, ...(name ? { name } : {}), ...(lang ? { lang } : {}) });
        return Promise.resolve();
      },
      usernameOwner: (u) =>
        Promise.resolve([...people.values()].find((p) => p.username === u)?.id ?? null),
      setUsername: (id, username) => {
        const p = people.get(id);
        if (!p) return Promise.resolve();
        if ([...people.values()].some((o) => o.username === username && o.id !== id)) {
          return Promise.reject(new StoreRefusal("USERNAME_TAKEN"));
        }
        if (p.usernameChangedAt) return Promise.reject(new StoreRefusal("TOO_SOON"));
        people.set(id, { ...p, username, usernameChangedAt: new Date() });
        return Promise.resolve();
      },
      remove: (id) => {
        people.delete(id);
        return Promise.resolve();
      },
    };
    const verifier: AuthVerifier = {
      verify: (token) =>
        Promise.resolve([ME, ANNA].includes(token) ? { userId: token, kind: "user" } : null),
    };
    const auth = requireAuth(verifier, { timeoutMs: 100 });
    const limit = requireQuota(allowAll, { cost: 1, timeoutMs: 100 });
    const { app } = setup({
      account: {
        ...createAccount({
          accounts: store,
          calls: { translatedSecondsToday: () => Promise.resolve(60) },
          budget: { peek: (_key, max) => Promise.resolve(max) },
        }),
        auth,
        limit,
      },
    });
    return (as: string | null, method: string, path: string, json?: unknown) =>
      app.request(path, {
        method,
        headers: {
          ...(as ? { authorization: `Bearer ${as}` } : {}),
          ...(json === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(json === undefined ? {} : { body: JSON.stringify(json) }),
      });
  }

  it("every route needs sign-in", async () => {
    const api = accountApi();
    expect((await api(null, "GET", "/api/me")).status).toBe(401);
    expect((await api(null, "GET", "/api/usernames/vikram")).status).toBe(401);
  });

  it("GET /api/me returns your account with phone and today's translation", async () => {
    const res = await accountApi()(ME, "GET", "/api/me");
    expect(res.status).toBe(200);
    const { me } = z.object({ me: meSchema }).parse(await res.json());
    expect(me).toMatchObject({ id: ME, phone: "+998901234567", usernameChangeableAt: null });
    expect(me.translation.callSecondsLeft).toBe(120 * 60 - 60);
  });

  it("PATCH /api/me changes name and language; bad input is 400", async () => {
    const api = accountApi();
    const res = await api(ME, "PATCH", "/api/me", { name: "  Vik  ", lang: "uz" });
    expect(res.status).toBe(200);
    expect(z.object({ me: meSchema }).parse(await res.json()).me).toMatchObject({
      name: "Vik",
      lang: "uz",
    });
    expect((await api(ME, "PATCH", "/api/me", { lang: "fr" })).status).toBe(400);
    expect((await api(ME, "PATCH", "/api/me", { name: "" })).status).toBe(400);
    expect((await api(ME, "PATCH", "/api/me", { name: "x".repeat(41) })).status).toBe(400);
    expect((await api(ME, "PATCH", "/api/me", { phone: "+1" })).status).toBe(400);
  });

  it("GET /api/usernames/:username says whether a name is free", async () => {
    const api = accountApi();
    const check = async (u: string) =>
      usernameAvailabilitySchema.parse(await (await api(ME, "GET", `/api/usernames/${u}`)).json())
        .available;
    expect(await check("vikram")).toBe(true);
    expect(await check("Anna")).toBe(false);
    expect(await check("u0123456789ab")).toBe(false);
    expect(await check("no")).toBe(false);
  });

  it("PUT /api/me/username: 200, then 409 when taken and 429 within 30 days", async () => {
    const api = accountApi();
    expect((await api(ME, "PUT", "/api/me/username", { username: "anna" })).status).toBe(409);
    const ok = await api(ME, "PUT", "/api/me/username", { username: "Vikram" });
    expect(ok.status).toBe(200);
    const { me } = z.object({ me: meSchema }).parse(await ok.json());
    expect(me.username).toBe("vikram");
    expect(me.usernameChangeableAt).not.toBeNull();
    const again = await api(ME, "PUT", "/api/me/username", { username: "vikram_s" });
    expect(again.status).toBe(429);
    expect(errorEnvelopeSchema.parse(await again.json()).error.code).toBe("RATE_LIMITED");
    expect((await api(ME, "PUT", "/api/me/username", { username: "a b" })).status).toBe(400);
  });

  it('DELETE /api/me needs { confirm: "DELETE" }, then the account is gone', async () => {
    const api = accountApi();
    expect((await api(ME, "DELETE", "/api/me")).status).toBe(400);
    expect((await api(ME, "DELETE", "/api/me", { confirm: "delete" })).status).toBe(400);
    expect((await api(ME, "GET", "/api/me")).status).toBe(200);
    expect((await api(ME, "DELETE", "/api/me", { confirm: "DELETE" })).status).toBe(204);
    expect((await api(ME, "GET", "/api/me")).status).toBe(404);
  });

  it("browsers may send PATCH and PUT from allowed origins", async () => {
    const { app } = setup({ allowedOrigins: ["capacitor://localhost"] });
    const res = await app.request("/api/me", {
      method: "OPTIONS",
      headers: { origin: "capacitor://localhost", "access-control-request-method": "PATCH" },
    });
    expect(res.headers.get("access-control-allow-methods")).toMatch(/PATCH/);
    expect(res.headers.get("access-control-allow-methods")).toMatch(/PUT/);
  });
});

describe("operations (/api/features, /api/admin)", () => {
  const ADMIN = "a4000000-0000-4000-8000-000000000001";
  const USER = "b4000000-0000-4000-8000-000000000002";

  function opsApi({ failRead = false, failAudit = false } = {}) {
    let stored: Features = { calls: true, translation: true, voiceCloning: true };
    const audited: AuditEntry[] = [];
    const featureStore = {
      all: () => (failRead ? Promise.reject(new Error("db down")) : Promise.resolve(stored)),
      set: (name: keyof Features, enabled: boolean) => {
        stored = { ...stored, [name]: enabled };
        return Promise.resolve();
      },
    };
    const switches = createKillSwitches({ store: featureStore, now: () => new Date() });
    const verifier: AuthVerifier = {
      verify: (token) =>
        Promise.resolve([ADMIN, USER].includes(token) ? { userId: token, kind: "user" } : null),
    };
    const auth = requireAuth(verifier, { timeoutMs: 100 });
    const limit = requireQuota(allowAll, { cost: 1, timeoutMs: 100 });
    const admin = createAdmin({
      store: {
        audit: (entry) => {
          if (failAudit) return Promise.reject(new ServiceUnavailableError());
          audited.unshift(entry);
          return Promise.resolve();
        },
        recentAudit: (n) =>
          Promise.resolve(
            audited
              .slice(0, n)
              .map((e, i) => ({ ...e, id: audited.length - i, createdAt: new Date(0) })),
          ),
        usage: (days) =>
          Promise.resolve(
            Array.from({ length: days }, (_, i) => ({
              day: `2026-12-0${String(i + 1)}`,
              newPeople: 0,
              activePeople: 1,
              messages: 2,
              translatedMessages: 1,
              calls: 0,
              answeredCalls: 0,
              callMinutes: 0,
              translatedCallMinutes: 0,
            })),
          ),
      },
      features: featureStore,
      onSwitched: switches.forget,
      logger: createLogger({ level: "error", write: () => undefined }),
    });
    const { app } = setup({
      features: { current: switches.current, auth, limit },
      admin: {
        ...admin,
        auth: hiddenUnlessSignedIn(auth),
        limit,
        admin: requireAdmin((id) => Promise.resolve(id === ADMIN), { timeoutMs: 100 }),
      },
    });
    const api = (as: string, method: string, path: string, json?: unknown) =>
      app.request(path, {
        method,
        headers: {
          authorization: `Bearer ${as}`,
          ...(json === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(json === undefined ? {} : { body: JSON.stringify(json) }),
      });
    return { api, audited };
  }

  it("GET /api/features says what's on; can't tell is 503", async () => {
    const res = await opsApi().api(USER, "GET", "/api/features");
    expect(res.status).toBe(200);
    expect(featuresSchema.parse(await res.json())).toEqual({
      calls: true,
      translation: true,
      voiceCloning: true,
    });
    expect((await opsApi({ failRead: true }).api(USER, "GET", "/api/features")).status).toBe(503);
  });

  it("an admin flips a switch; everyone sees it at once on this server", async () => {
    const { api, audited } = opsApi();
    const res = await api(ADMIN, "PUT", "/api/admin/features/calls", { enabled: false });
    expect(res.status).toBe(200);
    expect(featuresSchema.parse(await res.json()).calls).toBe(false);
    expect(featuresSchema.parse(await (await api(USER, "GET", "/api/features")).json()).calls).toBe(
      false,
    );
    expect(audited[0]).toMatchObject({ adminId: ADMIN, action: "feature.set", target: "calls" });
  });

  it("signed out, /api/admin is a plain 404 too", async () => {
    const res = await opsApi().api("not-a-token", "GET", "/api/admin/usage");
    expect(res.status).toBe(404);
    expect(errorEnvelopeSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("anyone else gets a plain 404 on every admin route, and nothing is audited", async () => {
    const { api, audited } = opsApi();
    for (const [method, path, json] of [
      ["PUT", "/api/admin/features/calls", { enabled: false }],
      ["GET", "/api/admin/usage", undefined],
      ["GET", "/api/admin/audit", undefined],
    ] as const) {
      const res = await api(USER, method, path, json);
      expect(res.status).toBe(404);
      expect(errorEnvelopeSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
    }
    expect(audited).toEqual([]);
  });

  it("usage and audit views; bad input is 400 or 404", async () => {
    const { api } = opsApi();
    const usage = await api(ADMIN, "GET", "/api/admin/usage?days=3");
    expect(adminUsageSchema.parse(await usage.json()).days).toHaveLength(3);
    expect((await api(ADMIN, "GET", "/api/admin/usage?days=91")).status).toBe(400);
    expect(
      (await api(ADMIN, "PUT", "/api/admin/features/teleport", { enabled: true })).status,
    ).toBe(404);
    expect((await api(ADMIN, "PUT", "/api/admin/features/calls", { enabled: "no" })).status).toBe(
      400,
    );
    const audit = await api(ADMIN, "GET", "/api/admin/audit?limit=5");
    expect(adminAuditSchema.parse(await audit.json()).entries.map((e) => e.action)).toEqual([
      "audit.read",
      "usage.read",
    ]);
  });

  it("no audit row, no admin action: 503", async () => {
    const { api } = opsApi({ failAudit: true });
    expect((await api(ADMIN, "PUT", "/api/admin/features/calls", { enabled: false })).status).toBe(
      503,
    );
  });
});

describe("your own voice (/api/me/voice)", () => {
  const ME = "a9000000-0000-4000-8000-000000000001";

  function voiceApi({ provider = true, switchOn = true } = {}) {
    let row: VoiceAttempt | null = null;
    const store: VoiceStore = {
      get: () => Promise.resolve(row),
      start: (_u, attemptId) => {
        row = { attemptId, status: "processing", createdAt: new Date("2026-12-04T10:00:00Z") };
        return Promise.resolve();
      },
      finish: (_u, _a, voiceId) => {
        if (row) row = { ...row, status: voiceId ? "ready" : "failed" };
        return Promise.resolve(null);
      },
      remove: () => {
        row = null;
        return Promise.resolve(null);
      },
      queueDeletion: () => Promise.resolve(),
      pendingDeletions: () => Promise.resolve([]),
      forgetDeletion: () => Promise.resolve(),
    };
    const jobs: Promise<void>[] = [];
    const voice = createVoice({
      store,
      cloner: provider
        ? { create: () => Promise.resolve({ voiceId: "v1" }), remove: () => Promise.resolve() }
        : undefined,
      budget: { take: () => Promise.resolve(2), peek: () => Promise.resolve(3) },
      now: () => new Date("2026-12-04T10:00:00Z"),
      background: (job) => jobs.push(job),
      logger: createLogger({ level: "error", write: () => undefined }),
    });
    const verifier: AuthVerifier = {
      verify: (token) => Promise.resolve(token === ME ? { userId: ME, kind: "user" } : null),
    };
    const { app } = setup({
      voice: {
        ...voice,
        auth: requireAuth(verifier, { timeoutMs: 100 }),
        limit: requireQuota(allowAll, { cost: 1, timeoutMs: 100 }),
        voiceCloningOn: requireSwitch(
          () => Promise.resolve(switchOn),
          "Voice cloning is switched off for now. Try again later",
        ),
      },
    });
    const upload = (
      fields: { audio?: Blob; consent?: string } = {
        audio: new Blob([new Uint8Array(2048)], { type: "audio/mp4" }),
        consent: "true",
      },
    ) => {
      const form = new FormData();
      if (fields.audio) form.set("audio", fields.audio, "voice.m4a");
      if (fields.consent !== undefined) form.set("consent", fields.consent);
      return app.request("/api/me/voice", {
        method: "POST",
        headers: { authorization: `Bearer ${ME}` },
        body: form,
      });
    };
    const call = (method: string) =>
      app.request("/api/me/voice", { method, headers: { authorization: `Bearer ${ME}` } });
    return { app, upload, call, settle: () => Promise.all(jobs) };
  }

  it("no voice yet is null; an upload is 202 processing, then ready", async () => {
    const { upload, call, settle } = voiceApi();
    expect(await (await call("GET")).json()).toEqual({ voice: null });
    const res = await upload();
    expect(res.status).toBe(202);
    expect(myVoiceSchema.parse(await res.json())).toEqual({
      voice: { status: "processing", createdAt: "2026-12-04T10:00:00.000Z" },
    });
    await settle();
    expect(await (await call("GET")).json()).toMatchObject({ voice: { status: "ready" } });
  });

  it("uploads bigger than the normal body limit get through; over 10 MB is 413", async () => {
    const { upload } = voiceApi();
    // setup() caps ordinary bodies at 1 KB; the 2 KB upload above passed, this one doesn't.
    const big = new Blob([new Uint8Array(11 * 1024 * 1024)], { type: "audio/mp4" });
    expect((await upload({ audio: big, consent: "true" })).status).toBe(413);
  });

  it("nothing is read before sign-in and the cheap checks pass", async () => {
    const big = new Blob([new Uint8Array(11 * 1024 * 1024)], { type: "audio/mp4" });
    const signedOut = await voiceApi().app.request("/api/me/voice", {
      method: "POST",
      body: big,
    });
    expect(signedOut.status).toBe(401);
    const none = await voiceApi({ provider: false }).upload({ audio: big, consent: "true" });
    expect(none.status).toBe(503);
  });

  it.each([
    ["no consent", { audio: new Blob([new Uint8Array(2048)], { type: "audio/mp4" }) }],
    [
      "consent not true",
      { audio: new Blob([new Uint8Array(2048)], { type: "audio/mp4" }), consent: "yes" },
    ],
    ["no audio", { consent: "true" }],
    [
      "not audio",
      { audio: new Blob([new Uint8Array(2048)], { type: "image/png" }), consent: "true" },
    ],
    [
      "too short",
      { audio: new Blob([new Uint8Array(10)], { type: "audio/mp4" }), consent: "true" },
    ],
  ])("%s is 400", async (_name, fields) => {
    const res = await voiceApi().upload(fields);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "VALIDATION_FAILED" } });
  });

  it("switched off or no provider is 503", async () => {
    const off = await voiceApi({ switchOn: false }).upload();
    expect(off.status).toBe(503);
    expect(await off.json()).toMatchObject({
      error: { message: "Voice cloning is switched off for now. Try again later" },
    });
    const none = await voiceApi({ provider: false }).upload();
    expect(none.status).toBe(503);
    expect(await none.json()).toMatchObject({
      error: { message: "Voice cloning isn't available yet" },
    });
  });

  it("delete is 204 and you're back on the standard voice; signed out is 401", async () => {
    const { app, upload, call, settle } = voiceApi();
    await upload();
    await settle();
    expect((await call("DELETE")).status).toBe(204);
    expect(await (await call("GET")).json()).toEqual({ voice: null });
    expect((await app.request("/api/me/voice")).status).toBe(401);
  });
});
