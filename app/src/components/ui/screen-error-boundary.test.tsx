import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenErrorBoundary } from "./screen-error-boundary.tsx";

afterEach(cleanup);

function Broken(): never {
  throw new Error("boom");
}

describe("ScreenErrorBoundary", () => {
  it("shows the screen when nothing breaks", () => {
    render(
      <ScreenErrorBoundary onRecover={vi.fn()}>
        <p>All good</p>
      </ScreenErrorBoundary>,
    );
    expect(screen.getByText("All good")).toBeDefined();
  });

  it("says what happened and offers a way back when the screen throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onRecover = vi.fn();
    render(
      <ScreenErrorBoundary onRecover={onRecover}>
        <Broken />
      </ScreenErrorBoundary>,
    );
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Go to chats" }));
    expect(onRecover).toHaveBeenCalledOnce();
  });
});
