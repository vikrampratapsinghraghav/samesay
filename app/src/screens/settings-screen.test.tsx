import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SettingsScreen } from "./settings-screen.tsx";

afterEach(cleanup);

describe("SettingsScreen", () => {
  it("shows the profile, tiles and switches, with Settings as the open tab", () => {
    render(<SettingsScreen />);
    expect(screen.getByRole("button", { name: /Vikram/ })).toBeDefined();
    expect(screen.getByRole("switch", { name: "Show captions" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(screen.getByRole("link", { name: "Settings" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });

  it("asks before signing out", () => {
    render(<SettingsScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("dialog", { name: "Sign out?" })).toBeDefined();
  });

  it("shows loading, saving and error states", () => {
    const { rerender } = render(<SettingsScreen state="loading" />);
    expect(screen.getByRole("status", { name: "Loading settings" })).toBeDefined();
    rerender(<SettingsScreen state="saving" />);
    expect(screen.getByRole("status").textContent).toBe("Saved");
    rerender(<SettingsScreen state="error" />);
    expect(screen.getByRole("alert").textContent).toContain("Couldn't save");
  });
});
