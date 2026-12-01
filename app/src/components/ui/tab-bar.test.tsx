import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TabBar } from "./tab-bar.tsx";

afterEach(cleanup);

describe("TabBar", () => {
  it("has three labelled tabs and marks the open one", () => {
    render(<TabBar current="calls" />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Calls" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Chats" }).getAttribute("aria-current")).toBeNull();
  });

  it("navigates in the app when given onNavigate", () => {
    const onNavigate = vi.fn();
    render(<TabBar current="chats" onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
    expect(onNavigate).toHaveBeenCalledWith("settings");
  });
});
