import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreenError } from "./screen-error.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Crashes({ when }: { when: boolean }): string {
  if (when) throw new Error("boom");
  return "All good";
}

describe("ScreenError", () => {
  it("shows a plain message instead of a blank page when a screen crashes", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <ScreenError>
        <Crashes when />
      </ScreenError>,
    );
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("tries the screen again when you tap Try again", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Harness() {
      const [broken, setBroken] = useState(true);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              setBroken(false);
            }}
          >
            Fix it
          </button>
          <ScreenError>
            <Crashes when={broken} />
          </ScreenError>
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Fix it" }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("All good")).toBeTruthy();
  });

  it("renders its screen untouched when nothing crashes", () => {
    render(
      <ScreenError>
        <Crashes when={false} />
      </ScreenError>,
    );
    expect(screen.getByText("All good")).toBeTruthy();
  });
});
