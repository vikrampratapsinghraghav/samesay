import { describe, expect, it, vi } from "vitest";
import { chooseEndpoints, createLiveApi, liveSwitch } from "./endpoints.ts";
import type { Http } from "./http.ts";
import { MockBackend } from "./mock-backend.ts";

describe("liveSwitch", () => {
  it("calls live endpoints for real and keeps planned ones mocked unless listed", () => {
    const isLive = liveSwitch("live", new Set(["getVoice"]));
    expect(isLive("listConversations")).toBe(true);
    expect(isLive("getVoice")).toBe(true);
    expect(isLive("deleteVoice")).toBe(false);
    expect(liveSwitch("mock", new Set(["getVoice"]))("listConversations")).toBe(false);
  });

  it("calls every shipped endpoint for real; only voice stays mocked", () => {
    const isLive = liveSwitch("live", new Set());
    for (const name of [
      "getMe",
      "updateMe",
      "checkUsername",
      "setUsername",
      "deleteAccount",
      "listBlocks",
      "block",
      "unblock",
      "report",
      "retryMessage",
      "getFeatures",
    ] as const) {
      expect(isLive(name), name).toBe(true);
    }
    for (const name of ["getVoice", "uploadVoice", "deleteVoice"] as const) {
      expect(isLive(name), name).toBe(false);
    }
  });
});

describe("createLiveApi", () => {
  it("builds the documented paths and bodies", async () => {
    const http = vi.fn(() =>
      Promise.resolve({ items: [], message: {}, call: {} }),
    ) as unknown as Http;
    const api = createLiveApi(http);
    await api.getTimeline("c1", { before: "2026-12-02T09:30:00.000Z", limit: 20 });
    await api.sendMessage("c1", "Hi", "k1");
    await api.answerCall("x1", "phone-1");
    const calls = (http as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls[0]?.slice(0, 2)).toEqual([
      "GET",
      "/api/conversations/c1/messages?before=2026-12-02T09%3A30%3A00.000Z&limit=20",
    ]);
    expect(calls[1]?.slice(0, 2)).toEqual(["POST", "/api/conversations/c1/messages"]);
    expect(calls[1]?.[2]).toMatchObject({ body: { text: "Hi", clientId: "k1" } });
    expect(calls[2]?.[2]).toMatchObject({ body: { device: "phone-1" } });
  });
});

describe("chooseEndpoints", () => {
  it("takes each endpoint from live or mock", () => {
    const mock = new MockBackend().api;
    const live = { ...mock, listConversations: vi.fn(), getMe: vi.fn() };
    const api = chooseEndpoints(live, mock, (name) => name === "listConversations");
    expect(api.listConversations).toBe(live.listConversations);
    expect(api.getMe).toBe(mock.getMe);
  });
});
