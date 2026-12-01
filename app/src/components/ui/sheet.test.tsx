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

  it("gives focus back to the opener when it closes", () => {
    const opener = document.createElement("button");
    document.body.append(opener);
    opener.focus();
    const { unmount } = render(
      <Sheet title="Send" onClose={vi.fn()}>
        <p>Photo</p>
      </Sheet>,
    );
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it("keeps focus where it is when the parent re-renders", () => {
    const { rerender } = render(
      <Sheet title="Send" onClose={() => undefined}>
        <button type="button">Cancel</button>
      </Sheet>,
    );
    screen.getByRole("button", { name: "Cancel" }).focus();
    rerender(
      <Sheet title="Send" onClose={() => undefined}>
        <button type="button">Cancel</button>
      </Sheet>,
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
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
