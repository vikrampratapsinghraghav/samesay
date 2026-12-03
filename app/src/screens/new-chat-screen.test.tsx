import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { NewChatScreen } from "./new-chat-screen.tsx";

afterEach(cleanup);

describe("NewChatScreen", () => {
  it("shows the invite row and each contact's language", () => {
    renderWithServices(<NewChatScreen state="default" />);
    expect(screen.getByRole("heading", { name: "New chat" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Close" })).toBeDefined();
    expect(screen.getByRole("button", { name: /Invite to Samesay/ })).toBeDefined();
    expect(screen.getByRole("list", { name: "On Samesay" })).toBeDefined();
    expect(screen.getAllByText("Reads Oʻzbekcha")).toHaveLength(2);
    expect(screen.getByText("Reads English")).toBeDefined();
  });

  it("filters contacts as you type", () => {
    renderWithServices(<NewChatScreen state="default" />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search contacts" }), {
      target: { value: "jam" },
    });
    expect(screen.getByText("James")).toBeDefined();
    expect(screen.queryByText("Dad")).toBeNull();
  });

  it("offers an invite when no one matches", () => {
    renderWithServices(<NewChatScreen state="no-results" />);
    expect(
      screen.getByRole("heading", { name: "No one called Zarina on Samesay yet" }),
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Invite Zarina" })).toBeDefined();
  });

  it("confirms the copied invite link", () => {
    renderWithServices(<NewChatScreen state="invite-copied" />);
    expect(screen.getByRole("status").textContent).toContain("Invite link copied");
  });

  it("copies the link when the invite row is tapped", () => {
    renderWithServices(<NewChatScreen state="default" />);
    fireEvent.click(screen.getByRole("button", { name: /Invite to Samesay/ }));
    expect(screen.getByText("Invite link copied")).toBeDefined();
  });

  it("shows skeleton rows while contacts load", () => {
    renderWithServices(<NewChatScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading contacts" })).toBeDefined();
  });

  it("says so when contacts can't load", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "listConversations").mockRejectedValue(
      new ApiError({ status: 429, code: "RATE_LIMITED", message: "Slow down" }),
    );
    renderWithServices(<NewChatScreen />, { services });
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't load your contacts");
  });

  it("says so when a chat can't be opened", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "openConversation").mockRejectedValue(
      new ApiError({ status: 503, code: "SERVICE_UNAVAILABLE", message: "Try again in a minute" }),
    );
    renderWithServices(<NewChatScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: /Dad/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("Try again in a minute");
  });

  it("has a fixed error look for the gallery", () => {
    renderWithServices(<NewChatScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load your contacts");
  });
});
