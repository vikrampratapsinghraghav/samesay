import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App, routeFromPath } from "./app.tsx";
import { mockServices } from "./test/services.tsx";

afterEach(cleanup);

const tap = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const tapLink = (name: string) => {
  fireEvent.click(screen.getByRole("link", { name }));
};
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });

describe("App on mock data", () => {
  it("goes from Welcome through sign-in and setup to the chat list", async () => {
    render(<App path="/" services={mockServices()} />);
    tap("Get started");
    await heading("Your phone number");
    tap("Send code");
    await heading("Enter the code");
    fireEvent.paste(screen.getByRole("textbox", { name: "Digit 1 of 6" }), {
      clipboardData: { getData: () => "481920" },
    });
    tap("Continue");
    await heading("Set up");
    // The voice is optional: Continue without recording.
    tap("Continue");
    await heading("Chats");
    expect(await screen.findByRole("list", { name: "Chats" })).toBeDefined();
  });

  it("switches tabs, opens a chat, sends a message and gets a translated reply", async () => {
    render(<App path="/screens/chats" services={mockServices()} />);
    tapLink("Calls");
    await heading("Calls");
    tapLink("Settings");
    await heading("Settings");
    tapLink("Chats");
    fireEvent.click(await screen.findByRole("button", { name: /Mexriniso/ }));
    await heading("Mexriniso");
    const log = await screen.findByRole("log");
    expect(within(log).getByText("Great, I'll wait!")).toBeDefined();
    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "How are you?" },
    });
    tap("Send");
    expect(await within(log).findByText("Qalaysiz?")).toBeDefined();
    expect(await within(log).findByText("Thank you!")).toBeDefined();
    tap("Attach");
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    tap("Cancel");
    tap("Back");
    await heading("Chats");
  });

  it("rings with a demo incoming call from Settings and answers it", async () => {
    render(<App path="/screens/settings" services={mockServices()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Demo incoming call" }));
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(await screen.findByRole("group", { name: "Call controls" })).toBeDefined();
    tap("End call");
    expect(await screen.findByText(/Call ended/)).toBeDefined();
  });

  it("opens every screen state from Settings", async () => {
    render(<App path="/screens/settings" services={mockServices()} />);
    fireEvent.click(await screen.findByRole("button", { name: "All screens and states" }));
    await heading("All screens");
  });
});

describe("App when a screen breaks", () => {
  it("shows a way out instead of a blank page, and the other screens still work", async () => {
    const services = mockServices();
    const realOnCalls = services.live.onCalls.bind(services.live);
    let watchers = 0;
    // The always-on incoming-call watcher works; the Calls screen's own watcher throws.
    services.live.onCalls = (listener) => {
      watchers += 1;
      if (watchers > 1) throw new Error("realtime broke");
      return realOnCalls(listener);
    };
    render(<App path="/screens/calls" services={services} />);
    expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeDefined();
    tap("Go to chats");
    await heading("Chats");
  });
});

describe("routeFromPath", () => {
  it("reads the gallery paths and sends everything else to Welcome", () => {
    expect(routeFromPath("/")).toEqual({ screen: "welcome" });
    expect(routeFromPath("/screens")).toEqual({ screen: "gallery" });
    expect(routeFromPath("/screens/chat/offline")).toEqual({ screen: "chat", state: "offline" });
  });
});
