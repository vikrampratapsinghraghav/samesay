import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "./button.tsx";

afterEach(cleanup);

describe("Button", () => {
  it("runs onClick when tapped", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Send code</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Send code" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("is a plain button by default, so it never submits a form by accident", () => {
    render(<Button>Send code</Button>);
    expect(screen.getByRole("button").getAttribute("type")).toBe("button");
  });

  it("shows the -ing verb and is disabled while loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading="Sending…" onClick={onClick}>
        Send code
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Sending…" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("can be disabled", () => {
    render(<Button disabled>Continue</Button>);
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
  });
});
