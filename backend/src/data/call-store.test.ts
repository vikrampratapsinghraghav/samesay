import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseCallStore } from "./call-store.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const URL_BASE = "https://example.supabase.co";

interface Seen {
  method: string;
  path: string;
  search: URLSearchParams;
  body: unknown;
}

/** A Supabase stand-in: records each request and answers with the given status and JSON. */
function fakeSupabase(answer: (req: Seen) => { status?: number; json: unknown }) {
  const seen: Seen[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const text = typeof init?.body === "string" ? init.body : "";
    const req = {
      method: init?.method ?? "GET",
      path: url.pathname,
      search: url.searchParams,
      body: text ? (JSON.parse(text) as unknown) : undefined,
    };
    seen.push(req);
    const { status = 200, json } = answer(req);
    return Promise.resolve(
      new Response(JSON.stringify(json), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );
  };
  const client = createSupabaseAdmin({ url: URL_BASE, secretKey: "your-secret-key", fetch });
  return { store: createSupabaseCallStore(client), seen };
}

const ROW = {
  id: "9b2c1f4e-0000-4000-8000-000000000001",
  code: "c-abcdefghjkmn",
  conversation_id: "9b2c1f4e-0000-4000-8000-0000000000c1",
  caller_id: "9b2c1f4e-0000-4000-8000-0000000000a1",
  callee_id: "9b2c1f4e-0000-4000-8000-0000000000b1",
  type: "audio",
  state: "ringing",
  created_at: "2026-12-01T12:00:00+00:00",
  ring_expires_at: "2026-12-01T12:00:45+00:00",
  answered_at: null,
  caller_joined_at: null,
  callee_joined_at: null,
  ended_at: null,
  seconds: null,
};

const START = {
  callerId: ROW.caller_id,
  conversationId: ROW.conversation_id,
  type: "audio" as const,
  code: ROW.code,
  ringSeconds: 45,
  ringLimit: 5,
};

describe("Supabase call store", () => {
  it("starts a call through start_call() and returns it with real dates", async () => {
    const { store, seen } = fakeSupabase(() => ({ json: ROW }));
    const call = await store.start(START);
    expect(seen[0]).toMatchObject({ method: "POST", path: "/rest/v1/rpc/start_call" });
    expect(seen[0]?.body).toEqual({
      p_caller: ROW.caller_id,
      p_conversation: ROW.conversation_id,
      p_type: "audio",
      p_code: ROW.code,
      p_ring_seconds: 45,
      p_ring_limit: 5,
    });
    expect(call).toMatchObject({ id: ROW.id, state: "ringing", calleeId: ROW.callee_id });
    expect(call.ringExpiresAt).toEqual(new Date("2026-12-01T12:00:45Z"));
    expect(call.answeredAt).toBeNull();
  });

  it("someone outside the conversation can't start a call", async () => {
    const { store } = fakeSupabase(() => ({
      status: 400,
      json: { code: "P0001", message: "NOT_A_MEMBER", details: null, hint: null },
    }));
    await expect(store.start(START)).rejects.toEqual(new StoreRefusal("NOT_A_MEMBER"));
  });

  it("ringing the same person a 6th time in an hour is refused (429)", async () => {
    const { store } = fakeSupabase(() => ({
      status: 400,
      json: { code: "P0001", message: "RING_LIMIT", details: null, hint: null },
    }));
    await expect(store.start(START)).rejects.toEqual(new StoreRefusal("RING_LIMIT"));
  });

  it("calling someone blocked either way is refused", async () => {
    const { store } = fakeSupabase(() => ({
      status: 400,
      json: { code: "P0001", message: "BLOCKED", details: null, hint: null },
    }));
    await expect(store.start(START)).rejects.toEqual(new StoreRefusal("BLOCKED"));
  });

  it("finds a call by id, or null when there is none", async () => {
    const found = fakeSupabase(() => ({ json: [ROW] }));
    await expect(found.store.find(ROW.id)).resolves.toMatchObject({ code: ROW.code });
    expect(found.seen[0]?.search.get("id")).toBe(`eq.${ROW.id}`);

    const none = fakeSupabase(() => ({ json: [] }));
    await expect(none.store.find(ROW.id)).resolves.toBeNull();
  });

  it("updates only while the call is still in the state it was read in (first writer wins)", async () => {
    const accepted = { ...ROW, state: "accepted", answered_at: "2026-12-01T12:00:06+00:00" };
    const { store, seen } = fakeSupabase(() => ({ json: [accepted] }));
    const call = await store.updateIfState(ROW.id, "ringing", {
      state: "accepted",
      answeredAt: new Date("2026-12-01T12:00:06Z"),
    });
    expect(seen[0]).toMatchObject({ method: "PATCH", path: "/rest/v1/calls" });
    expect(seen[0]?.search.get("id")).toBe(`eq.${ROW.id}`);
    expect(seen[0]?.search.get("state")).toBe("eq.ringing");
    expect(seen[0]?.body).toEqual({
      state: "accepted",
      answered_at: "2026-12-01T12:00:06.000Z",
    });
    expect(call?.state).toBe("accepted");
  });

  it("returns null when another device changed the call first", async () => {
    const { store } = fakeSupabase(() => ({ json: [] }));
    await expect(store.updateIfState(ROW.id, "ringing", { state: "accepted" })).resolves.toBeNull();
  });

  it("lists calls that rang out or were never joined", async () => {
    const { store, seen } = fakeSupabase(() => ({ json: [ROW] }));
    const due = await store.listOverdue(new Date("2026-12-01T12:01:00Z"), {
      notJoinedBefore: new Date("2026-12-01T12:00:30Z"),
      startedBefore: new Date("2026-12-01T08:01:00Z"),
    });
    expect(due).toHaveLength(1);
    expect(seen[0]?.search.get("or")).toBe(
      "(and(state.eq.ringing,ring_expires_at.lte.2026-12-01T12:01:00.000Z)," +
        "and(state.eq.accepted,answered_at.lte.2026-12-01T12:00:30.000Z,or(caller_joined_at.is.null,callee_joined_at.is.null))," +
        "and(state.eq.accepted,answered_at.lte.2026-12-01T08:01:00.000Z))",
    );
  });

  it("lists a chat's calls for its timeline, newest first", async () => {
    const { store, seen } = fakeSupabase(() => ({ json: [ROW] }));
    await expect(
      store.listByConversation(ROW.conversation_id, { limit: 50 }),
    ).resolves.toHaveLength(1);
    expect(seen[0]?.search.get("conversation_id")).toBe(`eq.${ROW.conversation_id}`);
    expect(seen[0]?.search.get("order")).toBe("created_at.desc");
  });

  it("finds the call for a LiveKit room by its code", async () => {
    const { store, seen } = fakeSupabase(() => ({ json: [ROW] }));
    await expect(store.findByCode(ROW.code)).resolves.toMatchObject({ id: ROW.id });
    expect(seen[0]?.search.get("code")).toBe(`eq.${ROW.code}`);
  });

  it("an unexpected answer from the database is an outage, not data", async () => {
    const { store } = fakeSupabase(() => ({ json: [{ ...ROW, state: "flying" }] }));
    await expect(store.find(ROW.id)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it("a database error is an outage (503)", async () => {
    const { store } = fakeSupabase(() => ({ status: 500, json: { message: "boom" } }));
    await expect(store.find(ROW.id)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
  it("lists a person's calls across every chat, newest first", async () => {
    const { store, seen } = fakeSupabase(() => ({ json: [ROW] }));
    await expect(
      store.listForUser(ROW.caller_id, { before: new Date("2026-12-02T00:00:00Z"), limit: 20 }),
    ).resolves.toHaveLength(1);
    expect(seen[0]?.search.get("or")).toBe(
      `(caller_id.eq.${ROW.caller_id},callee_id.eq.${ROW.caller_id})`,
    );
    expect(seen[0]?.search.get("order")).toBe("created_at.desc");
    expect(seen[0]?.search.get("limit")).toBe("20");
  });
});
