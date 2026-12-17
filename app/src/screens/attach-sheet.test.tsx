import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachSheet } from "./attach-sheet.tsx";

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
