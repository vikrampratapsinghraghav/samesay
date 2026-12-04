import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { createSupabaseConversationStore } from "./conversation-store.js";
import { createSupabaseMessageStore } from "./message-store.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseAdmin } from "./supabase-client.js";

interface Seen {
  method: string;
  path: string;
  search: URLSearchParams;
  body: unknown;
}

function fake(answer: (req: Seen, n: number) => { status?: number; json: unknown }) {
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
    const { status = 200, json } = answer(req, seen.length);
    return Promise.resolve(
      new Response(JSON.stringify(json), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );
  };
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch,
  });
  return {
    conversations: createSupabaseConversationStore(db),
    messages: createSupabaseMessageStore(db),
    seen,
  };
}

const A = "9b2c1f4e-0000-4000-8000-0000000000a1";
const B = "9b2c1f4e-0000-4000-8000-0000000000b1";
const CONV = "9b2c1f4e-0000-4000-8000-0000000000c1";
const ROW = {
  id: "9b2c1f4e-0000-4000-8000-000000000001",
  conversation_id: CONV,
  sender_id: A,
  client_id: "9b2c1f4e-0000-4000-8000-0000000000d1",
  body: "See you at 7",
  lang: "en",
  translation: null,
  translation_lang: null,
  translation_status: "pending",
  created_at: "2026-12-01T12:00:00+00:00",
};

describe("Supabase conversation store", () => {
  it("opens a chat through open_conversation()", async () => {
    const { conversations, seen } = fake(() => ({ json: CONV }));
    await expect(conversations.open(A, B)).resolves.toBe(CONV);
    expect(seen[0]).toMatchObject({
      path: "/rest/v1/rpc/open_conversation",
      body: { p_user: A, p_other: B },
    });
  });

  it("finds the other member, or null for someone not in the chat", async () => {
    const { conversations } = fake(() => ({ json: [{ user_id: A }, { user_id: B }] }));
    await expect(conversations.otherMember(CONV, A)).resolves.toBe(B);
    await expect(
      conversations.otherMember(CONV, "9b2c1f4e-0000-4000-8000-0000000000ff"),
    ).resolves.toBeNull();
  });

  it("moves the read mark only forward", async () => {
    const { conversations, seen } = fake(() => ({ json: [] }));
    await conversations.markSeen(CONV, B, "read", new Date("2026-12-01T12:05:00Z"));
    expect(seen[0]?.method).toBe("PATCH");
    expect(seen[0]?.body).toEqual({
      last_read_at: "2026-12-01T12:05:00.000Z",
      last_delivered_at: "2026-12-01T12:05:00.000Z",
    });
    expect(seen[0]?.search.get("or")).toBe(
      "(last_read_at.is.null,last_read_at.lt.2026-12-01T12:05:00.000Z)",
    );
  });

  it("maps the chat list, and an odd row is an outage", async () => {
    const row = {
      conversation_id: CONV,
      other_id: B,
      other_name: "Anna",
      other_username: "anna",
      other_lang: "uz",
      other_last_seen_at: "2026-12-01T11:00:00+00:00",
      last_message_id: ROW.id,
      last_sender_id: A,
      last_body: "See you at 7",
      last_translation: null,
      last_call_type: "video",
      last_call_state: "missed",
      last_call_caller_id: B,
      last_at: "2026-12-01T12:00:00+00:00",
      unread: 1,
      other_delivered_at: "2026-12-01T12:00:05+00:00",
      other_read_at: null,
    };
    const ok = fake(() => ({ json: [row] }));
    expect(await ok.conversations.list(B)).toMatchObject([
      {
        conversationId: CONV,
        other: { name: "Anna", lastSeenAt: new Date("2026-12-01T11:00:00Z") },
        lastMessage: { body: "See you at 7" },
        lastCall: { type: "video", state: "missed", callerId: B },
        unread: 1,
        otherDeliveredAt: new Date("2026-12-01T12:00:05Z"),
        otherReadAt: null,
      },
    ]);
    const odd = fake(() => ({ json: [{ ...row, unread: -1 }] }));
    await expect(odd.conversations.list(B)).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});

describe("Supabase message store", () => {
  const NEW = {
    conversationId: CONV,
    senderId: A,
    clientId: ROW.client_id,
    body: "See you at 7",
    lang: "en",
    translationStatus: "pending" as const,
  };

  it("inserts a new message", async () => {
    const { messages, seen } = fake(() => ({ json: [ROW] }));
    await expect(messages.insert(NEW)).resolves.toMatchObject({
      created: true,
      message: { body: "See you at 7" },
    });
    expect(seen[0]?.search.get("on_conflict")).toBe("conversation_id,sender_id,client_id");
  });

  it("a resend returns the first message instead of a second one", async () => {
    const { messages } = fake((_req, n) => ({ json: n === 1 ? [] : [ROW] }));
    await expect(messages.insert(NEW)).resolves.toMatchObject({
      created: false,
      message: { id: ROW.id },
    });
  });

  it("records a translation only while the message is still pending", async () => {
    const { messages, seen } = fake(() => ({
      json: [{ ...ROW, translation_status: "done", translation: "7 da", translation_lang: "uz" }],
    }));
    await messages.setTranslation(ROW.id, {
      status: "done",
      translation: "7 da",
      translationLang: "uz",
    });
    expect(seen[0]?.search.get("translation_status")).toBe("eq.pending");
  });

  it("pages newest first before a time, oldest first after one", async () => {
    const { messages, seen } = fake(() => ({ json: [ROW] }));
    await messages.page(CONV, { before: new Date("2026-12-01T13:00:00Z"), limit: 50 });
    await messages.page(CONV, { after: new Date("2026-12-01T11:00:00Z"), limit: 50 });
    expect(seen[0]?.search.get("order")).toBe("created_at.desc");
    expect(seen[0]?.search.get("created_at")).toBe("lt.2026-12-01T13:00:00.000Z");
    expect(seen[1]?.search.get("order")).toBe("created_at.asc");
    expect(seen[1]?.search.get("created_at")).toBe("gt.2026-12-01T11:00:00.000Z");
  });

  it("blocked either way: opening a chat or sending is a refusal, not an outage", async () => {
    const blocked = () => ({ status: 400, json: { code: "P0001", message: "BLOCKED" } });
    await expect(fake(blocked).conversations.open(A, B)).rejects.toEqual(
      new StoreRefusal("BLOCKED"),
    );
    await expect(
      fake(blocked).messages.insert({
        conversationId: CONV,
        senderId: A,
        clientId: ROW.client_id,
        body: "Hi",
        lang: "en",
        translationStatus: "none",
      }),
    ).rejects.toEqual(new StoreRefusal("BLOCKED"));
  });

  it("finds one message by id", async () => {
    const { messages, seen } = fake(() => ({ json: [ROW] }));
    await expect(messages.find(ROW.id)).resolves.toMatchObject({ id: ROW.id });
    expect(seen[0]?.search.get("id")).toBe(`eq.${ROW.id}`);
    await expect(fake(() => ({ json: [] })).messages.find(ROW.id)).resolves.toBeNull();
  });

  it("finds a message by its sender's client id", async () => {
    const { messages, seen } = fake(() => ({ json: [ROW] }));
    await expect(
      messages.findByClient(ROW.conversation_id, ROW.sender_id, ROW.client_id),
    ).resolves.toMatchObject({ id: ROW.id });
    expect(seen[0]?.search.get("client_id")).toBe(`eq.${ROW.client_id}`);
    expect(seen[0]?.search.get("sender_id")).toBe(`eq.${ROW.sender_id}`);
  });

  it("retry moves only a failed message back to pending", async () => {
    const { messages, seen } = fake(() => ({ json: [ROW] }));
    await expect(messages.retry(ROW.id)).resolves.toMatchObject({ translationStatus: "pending" });
    expect(seen[0]?.method).toBe("PATCH");
    expect(seen[0]?.search.get("translation_status")).toBe("eq.failed");
    expect(seen[0]?.body).toEqual({ translation_status: "pending" });
    await expect(fake(() => ({ json: [] })).messages.retry(ROW.id)).resolves.toBeNull();
  });

  it("fails stale pending translations through fail_stale_translations()", async () => {
    const { messages, seen } = fake(() => ({ json: 2 }));
    const before = new Date("2026-12-04T10:00:00Z");
    await expect(messages.failStale(before)).resolves.toBe(2);
    expect(seen[0]?.path).toContain("/rpc/fail_stale_translations");
    expect(seen[0]?.body).toEqual({ p_before: before.toISOString() });
    await expect(fake(() => ({ json: "x" })).messages.failStale(before)).rejects.toThrow();
  });
});
