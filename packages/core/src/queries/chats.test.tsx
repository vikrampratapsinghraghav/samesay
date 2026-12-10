import type { TimelineItem } from "@samesay/contracts";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { mockServices, wrapperFor } from "../test/render.tsx";
import {
  upsertItem,
  useConversations,
  useOpenConversation,
  isSearchable,
  usePeopleSearch,
  usePerson,
  usePersonByPhone,
  useRetryTranslation,
  useSendMessage,
  useTicks,
  useTimeline,
  useTyping,
} from "./chats.ts";

async function firstChatId() {
  const services = mockServices();
  const list = await services.api.listConversations();
  const id = list[0]?.id;
  if (!id) throw new Error("mock has no chats");
  return { services, id, other: list[0]?.other };
}

describe("upsertItem", () => {
  it("replaces by clientId and keeps newest first", () => {
    const msg = (clientId: string, createdAt: string, body = "x"): TimelineItem => ({
      kind: "message",
      message: {
        id: clientId,
        conversationId: "c",
        senderId: "s",
        clientId,
        body,
        lang: "en",
        translation: null,
        translationLang: null,
        translationStatus: "pending",
        createdAt,
      },
    });
    const items = upsertItem(
      [msg("a", "2026-01-01T00:00:00.000Z"), msg("b", "2026-01-02T00:00:00.000Z")],
      msg("a", "2026-01-03T00:00:00.000Z", "new"),
    );
    expect(items.map((i) => (i.kind === "message" ? i.message.body : ""))).toEqual(["new", "x"]);
  });
});

describe("chat hooks", () => {
  it("lists conversations", async () => {
    const services = mockServices();
    const { result } = renderHook(() => useConversations(), { wrapper: wrapperFor(services) });
    await waitFor(() => {
      expect(result.current.data?.length).toBeGreaterThan(0);
    });
  });

  it("loads a timeline, adds live messages and marks them read", async () => {
    const { services, id } = await firstChatId();
    const read = vi.spyOn(services.api, "markRead");
    const { result } = renderHook(() => useTimeline(id), { wrapper: wrapperFor(services) });
    await waitFor(() => {
      expect(result.current.data).toBeDefined();
    });
    const before = result.current.data?.length ?? 0;
    const delivered = vi.spyOn(services.api, "markDelivered");
    await services.api.sendMessage(id, "Hello", "client-1");
    await waitFor(() => {
      expect(result.current.data?.length).toBeGreaterThan(before);
    });
    expect(read).toHaveBeenCalled();
    // The other person replies after 50 ms: marked delivered and read.
    await waitFor(() => {
      expect(delivered).toHaveBeenCalled();
    });
    const call = services.mock.simulateIncomingCall("audio");
    if (call.conversationId === id) {
      await waitFor(() => {
        expect(result.current.data?.some((i) => i.kind === "call")).toBe(true);
      });
    }
    services.mock.dispose();
  });

  it("sends a message: sending, then the server copy", async () => {
    const { services, id } = await firstChatId();
    const wrapper = wrapperFor(services);
    const { result } = renderHook(() => ({ timeline: useTimeline(id), send: useSendMessage(id) }), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.timeline.data).toBeDefined();
    });
    act(() => {
      result.current.send.mutate({ text: "Salom", clientId: "k-1" });
    });
    await waitFor(() => {
      expect(result.current.send.isSuccess).toBe(true);
    });
    const sent = result.current.timeline.data?.find(
      (i) => i.kind === "message" && i.message.clientId === "k-1",
    );
    expect(sent?.kind === "message" && "local" in sent.message).toBe(false);
    services.mock.dispose();
  });

  it("keeps a failed message as unsent with the same clientId", async () => {
    const { services, id } = await firstChatId();
    vi.spyOn(services.api, "sendMessage").mockRejectedValue(
      new ApiError({ status: 0, code: "NETWORK", message: "offline" }),
    );
    const { result } = renderHook(() => ({ timeline: useTimeline(id), send: useSendMessage(id) }), {
      wrapper: wrapperFor(services),
    });
    await waitFor(() => {
      expect(result.current.timeline.data).toBeDefined();
    });
    act(() => {
      result.current.send.mutate({ text: "Salom", clientId: "k-2" });
    });
    await waitFor(() => {
      expect(result.current.send.isError).toBe(true);
    });
    const kept = result.current.timeline.data?.find(
      (i) => i.kind === "message" && i.message.clientId === "k-2",
    );
    expect(kept?.kind === "message" ? (kept.message as { local?: string }).local : "").toBe(
      "unsent",
    );
  });

  it("shows ticks and typing from live updates", async () => {
    const { services, id } = await firstChatId();
    const { result } = renderHook(() => ({ ticks: useTicks(id), typing: useTyping(id) }), {
      wrapper: wrapperFor(services),
    });
    await services.api.sendMessage(id, "Hi", "k-3");
    await waitFor(
      () => {
        expect(result.current.typing.typing).toBe(true);
        expect(result.current.ticks.lastReadAt).not.toBeNull();
      },
      { timeout: 2000 },
    );
    result.current.typing.notifyTyping();
    // Their next message ends "typing…".
    await services.api.sendMessage(id, "Again", "k-5");
    await waitFor(() => {
      expect(result.current.typing.typing).toBe(false);
    });
    services.mock.dispose();
  });

  it("finds people by username and phone, and opens a chat", async () => {
    const services = mockServices();
    const wrapper = wrapperFor(services);
    const byName = renderHook(() => usePerson("zarina"), { wrapper });
    const byPhone = renderHook(() => usePersonByPhone("+998901112233"), { wrapper });
    const skipped = renderHook(() => usePerson("x"), { wrapper });
    await waitFor(() => {
      expect(byName.result.current.data?.username).toBe("zarina");
      expect(byPhone.result.current.data?.username).toBe("zarina");
    });
    expect(skipped.result.current.fetchStatus).toBe("idle");
    const open = renderHook(() => useOpenConversation(), { wrapper });
    act(() => {
      open.result.current.mutate("zarina");
    });
    await waitFor(() => {
      expect(open.result.current.data?.conversationId).toBeDefined();
    });
  });

  it("retries a translation", async () => {
    const { services, id } = await firstChatId();
    const sent = await services.api.sendMessage(id, "Hi", "k-4");
    const { result } = renderHook(() => useRetryTranslation(id), {
      wrapper: wrapperFor(services),
    });
    act(() => {
      result.current.mutate(sent.id);
    });
    await waitFor(() => {
      expect(result.current.data?.translationStatus).toBe("done");
    });
    services.mock.dispose();
  });
});

describe("people search", () => {
  it("asks only once the text is searchable, and finds by name or username", async () => {
    const services = mockServices();
    const wrapper = wrapperFor(services);
    const found = renderHook(() => usePeopleSearch(" zar "), { wrapper });
    const short = renderHook(() => usePeopleSearch("za"), { wrapper });
    await waitFor(() => {
      expect(found.result.current.data?.map((p) => p.username)).toEqual(["zarina"]);
    });
    expect(short.result.current.fetchStatus).toBe("idle");
  });

  it("knows what the server will search", () => {
    expect(isSearchable("zar")).toBe(true);
    expect(isSearchable("  za ")).toBe(false);
    expect(isSearchable("+998901")).toBe(false);
    expect(isSearchable("a".repeat(41))).toBe(false);
  });
});
