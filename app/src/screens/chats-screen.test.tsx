import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ChatsScreen } from "./chats-screen.tsx";

afterEach(cleanup);

describe("ChatsScreen", () => {
  it("lists the six chats with the Chats tab open", () => {
    render(<ChatsScreen />);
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
});
