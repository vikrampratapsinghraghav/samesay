import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Services } from "../api/services.ts";
import { App } from "../app.tsx";
import { mockServices } from "../test/services.tsx";
import { render } from "@testing-library/react";

afterEach(cleanup);

describe("LiveChat safety", () => {
  it("blocks from the chat header, leaves the chat and drops it from the list", async () => {
    const services = mockServices();
    render(<App path="/screens/chats" services={services} />);
    fireEvent.click(await screen.findByRole("button", { name: /Dad/ }));
    fireEvent.click(await screen.findByRole("button", { name: "More options" }));
    fireEvent.click(screen.getByRole("button", { name: "Block Dad" }));
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    expect(await screen.findByRole("heading", { name: "Chats" })).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Dad/ })).toBeNull();
    });
    expect((await services.api.listBlocks()).map((p) => p.name)).toEqual(["Dad"]);
  });

  it("unblocks from Settings → Blocked people", async () => {
    const services = mockServices();
    const dad = (await services.api.listConversations()).find((c) => c.other.name === "Dad");
    if (!dad) throw new Error("seed has Dad");
    await services.api.block(dad.other.id);
    render(<App path="/screens/settings" services={services} />);
    fireEvent.click(await screen.findByRole("button", { name: "Blocked people" }));
    fireEvent.click(await screen.findByRole("button", { name: "Unblock Dad" }));
    expect(await screen.findByText("No one is blocked")).toBeDefined();
  });
});

async function openDad(services: Services) {
  render(<App path="/screens/chats" services={services} />);
  fireEvent.click(await screen.findByRole("button", { name: /Dad/ }));
}

async function dadChat(services: Services) {
  const dad = (await services.api.listConversations()).find((c) => c.other.name === "Dad");
  if (!dad) throw new Error("seed has Dad");
  return dad;
}

describe("LiveChat on the newer endpoints", () => {
  it("retries a translation that failed, without sending it again", async () => {
    const services = mockServices();
    const dad = await dadChat(services);
    const failed = {
      id: "00000000-0000-4000-8000-0000000000f1",
      conversationId: dad.id,
      senderId: services.auth.userId() ?? "",
      clientId: "00000000-0000-4000-8000-0000000000f2",
      body: "See you Friday",
      lang: "en",
      translation: null,
      translationLang: null,
      translationStatus: "failed" as const,
      createdAt: new Date().toISOString(),
    };
    vi.spyOn(services.api, "getTimeline").mockResolvedValue([{ kind: "message", message: failed }]);
    const retry = vi.spyOn(services.api, "retryMessage").mockResolvedValue({
      ...failed,
      translation: "Juma kuni koʻrishamiz",
      translationLang: "uz",
      translationStatus: "done",
    });
    const send = vi.spyOn(services.api, "sendMessage");
    await openDad(services);
    expect((await screen.findByRole("alert")).textContent).toBe("Not translated");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Juma kuni koʻrishamiz")).toBeDefined();
    expect(retry).toHaveBeenCalledWith(dad.id, failed.id);
    expect(send).not.toHaveBeenCalled();
  });

  it("hides calling when calls are switched off, and says when translation is", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "getFeatures").mockResolvedValue({
      calls: false,
      translation: false,
      voiceCloning: true,
    });
    await openDad(services);
    expect(await screen.findByText(/Translation is paused/)).toBeDefined();
    expect(screen.queryByRole("button", { name: "Voice call" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Video call" })).toBeNull();
  });

  it("keeps calling when the switches can't be read", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "getFeatures").mockRejectedValue(new Error("offline"));
    await openDad(services);
    expect(await screen.findByRole("button", { name: "Voice call" })).toBeDefined();
  });

  it("says when they were last seen", async () => {
    const services = mockServices();
    const dad = await dadChat(services);
    const seen = new Date(Date.now() - 60 * 60 * 1000);
    vi.spyOn(services.api, "listConversations").mockResolvedValue([
      { ...dad, other: { ...dad.other, lastSeenAt: seen.toISOString() } },
    ]);
    await openDad(services);
    expect(await screen.findByText(/^last seen /)).toBeDefined();
  });
});

describe("online now", () => {
  it("shows who is online in the chat list and the chat header", async () => {
    const services = mockServices();
    const dad = await dadChat(services);
    services.mock.setOnline([dad.other.id]);
    await openDad(services);
    expect(await screen.findByText("online")).toBeDefined();
    services.mock.setOnline([]);
    await waitFor(() => {
      expect(screen.queryByText("online")).toBeNull();
    });
  });

  it("marks online people in the chat list", async () => {
    const services = mockServices();
    const dad = await dadChat(services);
    services.mock.setOnline([dad.other.id]);
    render(<App path="/screens/chats" services={services} />);
    expect(await screen.findByRole("button", { name: /Dad, online/ })).toBeDefined();
  });

  it("doesn't offer Attach on real chats, which can't send photos yet", async () => {
    render(<App path="/screens/chats" services={mockServices()} />);
    fireEvent.click(await screen.findByRole("button", { name: /Dad/ }));
    await screen.findByRole("button", { name: "More options" });
    expect(screen.queryByRole("button", { name: "Attach" })).toBeNull();
  });
});
