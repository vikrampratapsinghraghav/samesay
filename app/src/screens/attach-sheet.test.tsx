import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachScreen, AttachSheet } from "./attach-sheet.tsx";

afterEach(cleanup);

describe("AttachSheet", () => {
  it("offers four things to send and a Cancel", () => {
    const onClose = vi.fn();
    render(<AttachSheet onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    for (const name of ["Photo", "Camera", "File", "Contact"]) {
      expect(screen.getByRole("button", { name })).toBeDefined();
    }
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("explains a refused permission and how to allow it", () => {
    render(<AttachSheet onClose={vi.fn()} permissionDenied="camera" />);
    expect(screen.getByRole("alert").textContent).toBe(
      "Samesay can't open your camera. Allow access in Settings, then try again.",
    );
  });
});

describe("AttachScreen", () => {
  it("shows the chat with the sheet open", () => {
    render(<AttachScreen />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the photos permission error", () => {
    render(<AttachScreen state="permission-denied" />);
    expect(screen.getByRole("alert").textContent).toContain("can't open your photos");
  });
});
