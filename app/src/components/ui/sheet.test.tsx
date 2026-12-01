import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Sheet } from "./sheet.tsx";

afterEach(cleanup);

describe("Sheet", () => {
  it("is a dialog named by its title", () => {
    render(
      <Sheet title="Send" onClose={vi.fn()}>
        <p>Photo</p>
      </Sheet>,
    );
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
  });

  it("takes focus when it opens", () => {
    render(
      <Sheet title="Send" onClose={vi.fn()}>
        <p>Photo</p>
      </Sheet>,
    );
    expect(document.activeElement).toBe(screen.getByRole("dialog"));
  });

  it("closes on Escape and on the scrim", () => {
    const onClose = vi.fn();
    const { container } = render(
      <Sheet title="Send" onClose={onClose}>
        <p>Photo</p>
      </Sheet>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    const scrim = container.querySelector("[aria-hidden=true]");
    if (scrim) fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
