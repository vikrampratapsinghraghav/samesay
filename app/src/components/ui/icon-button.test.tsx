import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "./icon-button.tsx";

afterEach(cleanup);

describe("IconButton", () => {
  it("is named by its label and runs onClick", () => {
    const onClick = vi.fn();
    render(<IconButton icon="phone" label="Voice call" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Voice call" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("keeps its icon out of the accessibility tree", () => {
    render(<IconButton icon="search" label="Search" />);
    const svg = screen.getByRole("button").querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });
});
