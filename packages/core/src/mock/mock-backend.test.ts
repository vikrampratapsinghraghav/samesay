import { afterEach, describe, expect, it, vi } from "vitest";
import { MockBackend } from "./mock-backend.ts";

let backend: MockBackend;
afterEach(() => {
  backend.dispose();
  vi.useRealTimers();
});

describe("MockBackend", () => {
  it("can start as a brand-new account that still needs a name and username", async () => {
    backend = new MockBackend({ latencyMs: 0, newAccount: true });
    const me = await backend.api.getMe();
    expect(me.name).toBe("Guest");
    expect(me.username).toMatch(/^u[0-9a-f]{12,}$/);
    expect(await backend.api.getVoice()).toBeNull();
  });

  it("lists the seeded chats, newest first, with unread counts", async () => {
    backend = new MockBackend({ latencyMs: 0 });
    const chats = await backend.api.listConversations();
    expect(chats[0]?.other.name).toBe("Mexriniso");
    expect(chats[0]?.unread).toBe(2);
  });

  it("returns the same message for a resend with the same clientId", async () => {
    backend = new MockBackend({ latencyMs: 0, replyMs: 60_000 });
    const [chat] = await backend.api.listConversations();
    const id = chat?.id ?? "";
    const first = await backend.api.sendMessage(
      id,
      "How are you?",
      "11111111-1111-4111-8111-111111111111",
    );
    const again = await backend.api.sendMessage(
      id,
      "How are you?",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(again.id).toBe(first.id);
    expect(first.translation).toBe("Qalaysiz?");
  });

  it("pushes your message, ticks and their reply as live events", async () => {
    vi.useFakeTimers();
    backend = new MockBackend({ latencyMs: 0, replyMs: 1000 });
    const chats = backend.api.listConversations();
    await vi.runAllTimersAsync();
    const id = (await chats)[0]?.id ?? "";
    const messages: string[] = [];
    const ticks = vi.fn();
    backend.events.onMessages(id, (m) => messages.push(m.body));
    backend.events.onMembers(ticks);
    const sent = backend.api.sendMessage(id, "Hello", "22222222-2222-4222-8222-222222222222");
    await vi.runAllTimersAsync();
    await sent;
    expect(messages).toEqual(["Hello", "Rahmat!"]);
    expect(ticks).toHaveBeenCalledOnce();
  });

  it("searches people by name or username, leaving out blocked people", async () => {
    backend = new MockBackend({ latencyMs: 0 });
    expect((await backend.api.searchPeople("oyd")).map((p) => p.name)).toEqual(["Oydin opa"]);
    expect((await backend.api.searchPeople("opa")).map((p) => p.username)).toEqual(["oydin"]);
    const [oydin] = await backend.api.searchPeople("oydin");
    await backend.api.block(oydin?.id ?? "");
    expect(await backend.api.searchPeople("oydin")).toEqual([]);
  });

  it("answers unknown people with 404", async () => {
    backend = new MockBackend({ latencyMs: 0 });
    await expect(backend.api.getPerson("nobody")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("runs without a global crypto, as on a phone (Hermes has none)", async () => {
    vi.stubGlobal("crypto", undefined);
    try {
      backend = new MockBackend({ latencyMs: 0, replyMs: 60_000 });
      const [chat] = await backend.api.listConversations();
      const sent = await backend.api.sendMessage(
        chat?.id ?? "",
        "Hello",
        "33333333-3333-4333-8333-333333333333",
      );
      const call = backend.simulateIncomingCall();
      expect(sent.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(call.id).not.toBe(sent.id);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("refuses to change an ended call with 410", async () => {
    backend = new MockBackend({ latencyMs: 0 });
    const call = backend.simulateIncomingCall();
    await backend.api.declineCall(call.id);
    await expect(backend.api.answerCall(call.id, "phone")).rejects.toMatchObject({ status: 410 });
  });

  it("remembers registered phones until they are forgotten", async () => {
    backend = new MockBackend({ latencyMs: 0 });
    await backend.api.registerDevice({
      token: "fcm-1",
      deviceId: "android-1",
      platform: "android",
      environment: "production",
    });
    expect(backend.pushTokens()).toEqual(["fcm-1"]);
    await backend.api.forgetDevice("fcm-1");
    expect(backend.pushTokens()).toEqual([]);
  });
});
