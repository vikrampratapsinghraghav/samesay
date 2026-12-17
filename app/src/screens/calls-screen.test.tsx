import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices } from "../test/services.tsx";
import { CallsScreen } from "./calls-screen.tsx";

afterEach(cleanup);

describe("CallsScreen", () => {
  it("lists four calls with a call-back button each", () => {
    renderWithServices(<CallsScreen state="default" />);
    const list = screen.getByRole("list", { name: "Recent calls" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getByText("Missed")).toBeDefined();
    expect(screen.getByText("Incoming · 24 min")).toBeDefined();
    expect(screen.getByRole("button", { name: "Call Dad" })).toBeDefined();
    expect(screen.getByRole("button", { name: "New call" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Calls" }).getAttribute("aria-current")).toBe("page");
  });

  it("shows skeleton rows while loading", () => {
    renderWithServices(<CallsScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading calls" })).toBeDefined();
  });

  it("explains how to make a first call", () => {
    renderWithServices(<CallsScreen state="empty" />);
    expect(screen.getByRole("heading", { name: "No calls yet" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Start a chat" })).toBeDefined();
  });

  it("says what went wrong and how to retry", () => {
    renderWithServices(<CallsScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load your calls");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });

  it("loads recent calls from the API, incoming and outgoing told apart", async () => {
    renderWithServices(<CallsScreen />);
    expect(await screen.findByText("Incoming · 24 min")).toBeDefined();
    expect(screen.getByText("Outgoing · 8 min")).toBeDefined();
    expect(screen.getByText("No answer")).toBeDefined();
    expect(screen.getAllByText("Missed")).toHaveLength(2);
  });
});
