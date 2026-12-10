import { describe, expect, it, vi } from "vitest";
import { createLiveApi } from "./endpoints.ts";
import type { Http } from "./http.ts";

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

  it("registers and forgets a phone for push", async () => {
    const http = vi.fn(() => Promise.resolve(undefined)) as unknown as Http;
    const api = createLiveApi(http);
    const phone = {
      token: "voip-1",
      deviceId: "ios-1",
      platform: "ios",
      environment: "sandbox",
      purpose: "calls",
    } as const;
    await api.registerDevice(phone);
    await api.forgetDevice("voip-1");
    const calls = (http as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls[0]).toEqual(["POST", "/api/devices", { body: phone }]);
    expect(calls[1]).toEqual(["DELETE", "/api/devices", { body: { token: "voip-1" } }]);
  });

  it("searches people with the text in the query string", async () => {
    const http = vi.fn(() => Promise.resolve({ people: [] })) as unknown as Http;
    await expect(createLiveApi(http).searchPeople("Zar ina")).resolves.toEqual([]);
    const calls = (http as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls[0]?.slice(0, 2)).toEqual(["GET", "/api/people/search?q=Zar%20ina"]);
  });
});
