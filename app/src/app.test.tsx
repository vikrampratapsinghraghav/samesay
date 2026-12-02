import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App, routeFromPath } from "./app.tsx";

afterEach(cleanup);

const tap = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const tapLink = (name: string) => {
  fireEvent.click(screen.getByRole("link", { name }));
};
const heading = (name: string) => screen.getByRole("heading", { level: 1, name });

describe("App navigation (mock screens)", () => {
  it("goes from Welcome through sign-in and setup to Chats", () => {
    render(<App path="/" />);
    tap("Get started");
    heading("Your phone number");
    tap("Send code");
    heading("Enter the code");
    tap("Back");
    tap("Send code");
    fireEvent.paste(screen.getByRole("textbox", { name: "Digit 1 of 6" }), {
      clipboardData: { getData: () => "481920" },
    });
    tap("Continue");
    heading("Set up");
    tap("Stop recording");
    tap("Continue");
    heading("Chats");
  });

  it("switches tabs and opens a chat, a call and the attach sheet", () => {
    render(<App path="/screens/chats" />);
    tapLink("Calls");
    heading("Calls");
    tapLink("Settings");
    heading("Settings");
    tapLink("Chats");
    fireEvent.click(screen.getByRole("button", { name: /Mexriniso/ }));
    heading("Mexriniso");
    tap("Attach");
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    tap("Cancel");
    tap("Voice call");
    expect(screen.getByText("04:31 · translating")).toBeDefined();
    tap("End call");
    expect(screen.getByText(/Call ended/)).toBeDefined();
    tap("Back to chat");
    heading("Mexriniso");
    tap("Back");
    heading("Chats");
  });

  it("reaches the incoming call and every screen state from Settings", () => {
    render(<App path="/screens/settings" />);
    tap("Demo incoming call");
    tap("Accept");
    expect(screen.getByRole("group", { name: "Call controls" })).toBeDefined();
    tap("End call");
    tap("All screens and states");
    heading("All screens");
  });
});

describe("routeFromPath", () => {
  it("reads the gallery paths and sends everything else to Welcome", () => {
    expect(routeFromPath("/")).toEqual({ screen: "welcome" });
    expect(routeFromPath("/screens")).toEqual({ screen: "gallery" });
    expect(routeFromPath("/screens/chat/offline")).toEqual({ screen: "chat", state: "offline" });
  });
});
