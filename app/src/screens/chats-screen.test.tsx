import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { networkError } from "../api/errors.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { ChatsScreen } from "./chats-screen.tsx";

afterEach(cleanup);

describe("ChatsScreen", () => {
  it("lists the six chats with the Chats tab open", () => {
    render(<ChatsScreen state="default" />);
    const list = screen.getByRole("list", { name: "Chats" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByText("Not sent")).toBeDefined();
    expect(screen.getByRole("link", { name: "Chats" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: "New chat" })).toBeDefined();
  });

  it("shows skeleton rows while loading", () => {
    render(<ChatsScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading chats" })).toBeDefined();
  });

  it("offers an invite when there are no chats", () => {
    render(<ChatsScreen state="empty" />);
    expect(screen.getByRole("heading", { name: "No chats yet" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Invite someone" })).toBeDefined();
  });

  it("keeps the list under the offline bar", () => {
    render(<ChatsScreen state="offline" />);
    expect(screen.getByText(/No internet/)).toBeDefined();
    expect(screen.getByRole("list", { name: "Chats" })).toBeDefined();
  });

  it("says what went wrong and how to retry", () => {
    render(<ChatsScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load your chats");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });

  it("loads the chat list from the API", async () => {
    renderWithServices(<ChatsScreen />);
    expect(screen.getByRole("status", { name: "Loading chats" })).toBeDefined();
    const list = await screen.findByRole("list", { name: "Chats" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(within(list).getByText("Great, I'll wait!")).toBeDefined();
    expect(within(list).getAllByText(/unread/)).toHaveLength(2);
  });

  it("says loading failed, not 'no chats', when the request keeps failing", async () => {
    const services = mockServices();
    services.api.listConversations = () => Promise.reject(networkError());
    renderWithServices(<ChatsScreen />, { services });
    const alert = await screen.findByRole("alert", {}, { timeout: 5000 });
    expect(alert.textContent).toContain("Couldn't load your chats");
    expect(screen.queryByRole("heading", { name: "No chats yet" })).toBeNull();
  });
});
