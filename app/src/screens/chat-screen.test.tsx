import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { ChatScreen } from "./chat-screen.tsx";

afterEach(cleanup);

describe("ChatScreen", () => {
  it("shows the conversation in both languages", () => {
    render(<ChatScreen />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByText("Today")).toBeDefined();
    expect(screen.getByText("Shall we talk this evening?")).toBeDefined();
    expect(screen.getByText("Bugun kechqurun gaplashamizmi?")).toBeDefined();
    expect(screen.getByRole("img", { name: "Read" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Play voice message" })).toBeDefined();
    expect(screen.getByRole("switch", { name: "Translate" })).toBeDefined();
    expect(screen.getByPlaceholderText("Write in English")).toBeDefined();
  });

  it("opens the attach sheet from the composer", () => {
    render(<ChatScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Attach" }));
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows bubble shapes while history loads", () => {
    render(<ChatScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading messages" })).toBeDefined();
  });

  it("invites a first message when the chat is empty", () => {
    render(<ChatScreen state="empty" />);
    expect(screen.getByRole("heading", { name: "Say hello" })).toBeDefined();
    expect(screen.getByText("Write in English. Mexriniso reads it in Oʻzbekcha.")).toBeDefined();
  });

  it("warns when offline", () => {
    render(<ChatScreen state="offline" />);
    expect(screen.getByText(/No internet/)).toBeDefined();
    expect(screen.getByRole("img", { name: "Sending" })).toBeDefined();
  });

  it("shows the original while translating", () => {
    render(<ChatScreen state="translating" />);
    expect(screen.getByText("Translating…")).toBeDefined();
    expect(screen.getByText("Ha, juda chiroyli!")).toBeDefined();
    expect(screen.getByRole("img", { name: "Sent" })).toBeDefined();
  });

  it("offers a retry for a message that was not sent", () => {
    render(<ChatScreen state="not-sent" />);
    expect(screen.getByRole("alert").textContent).toContain("Not sent");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });

  it("shows only what was written when translation is off", () => {
    render(<ChatScreen state="translation-off" />);
    expect(screen.getByRole("switch", { name: "Translate" }).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(screen.getByText("Bugun kechqurun gaplashamizmi?")).toBeDefined();
    expect(screen.queryByText("Shall we talk this evening?")).toBeNull();
    expect(screen.getByText("Yes, after dinner. Around eight?")).toBeDefined();
    expect(screen.queryByText("Ha, kechki ovqatdan keyin. Soat sakkizlarda?")).toBeNull();
  });

  it("says so when messages can't load", () => {
    render(<ChatScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load messages");
  });

  it("opens block and report from the header", () => {
    render(<ChatScreen />);
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    expect(screen.getByRole("button", { name: "Block Mexriniso" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Report Mexriniso" })).toBeDefined();
  });

  it("never shows the sample chat on live data when no chat is open", () => {
    const services = { ...mockServices(), mode: "live" as const };
    renderWithServices(<ChatScreen />, { services, route: { screen: "chat" } });
    expect(screen.queryByRole("heading", { name: "Mexriniso" })).toBeNull();
    expect(screen.getByRole("heading", { name: "No chat open" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Go to chats" })).toBeDefined();
  });
});
