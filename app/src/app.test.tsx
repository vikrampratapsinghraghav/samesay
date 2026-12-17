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
  it("goes from Welcome through sign-in, name and setup to the chat list", async () => {
    render(<App path="/" services={mockServices()} />);
    tap("Get started");
    await heading("Your phone number");
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "90 123 45 67" } });
    tap("Send code");
    await heading("Enter the code");
    fireEvent.paste(screen.getByRole("textbox", { name: "Digit 1 of 6" }), {
      clipboardData: { getData: () => "481920" },
    });
    tap("Continue");
    // Step 1 of 2: name and username (the mock account already has both).
    await screen.findByText("1 of 2");
    await screen.findByDisplayValue("vikram");
    tap("Continue");
    await screen.findByText("2 of 2");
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
    // Photos and files can't be sent yet, so a real chat offers no Attach.
    expect(screen.queryByRole("button", { name: "Attach" })).toBeNull();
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

describe("routeFromPath", () => {
  it("reads the gallery paths and sends everything else to Welcome", () => {
    expect(routeFromPath("/")).toEqual({ screen: "welcome" });
    expect(routeFromPath("/screens")).toEqual({ screen: "gallery" });
    expect(routeFromPath("/screens/chat/offline")).toEqual({ screen: "chat", state: "offline" });
  });

  it("opens on Chats when you're already signed in (live mode)", async () => {
    const services = mockServices();
    services.mode = "live";
    render(<App path="/" services={services} />);
    await heading("Chats");
  });

  it("stays on Welcome when you're signed out (live mode)", async () => {
    const services = mockServices();
    services.mode = "live";
    await services.auth.signOut();
    render(<App path="/" services={services} />);
    expect(await screen.findByRole("button", { name: "Get started" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: "Chats" })).toBeNull();
  });
});
