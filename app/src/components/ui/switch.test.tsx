import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Switch } from "./switch.tsx";

afterEach(cleanup);

describe("Switch", () => {
  it("is a switch with its state", () => {
    render(<Switch checked label="Show captions" onChange={vi.fn()} />);
    const sw = screen.getByRole("switch", { name: "Show captions" });
    expect(sw.getAttribute("aria-checked")).toBe("true");
  });

  it("asks for the opposite state when tapped", () => {
    const onChange = vi.fn();
    render(<Switch checked={false} label="Translate" onChange={onChange} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("can take its name from a visible label", () => {
    render(
      <>
        <span id="lbl">Translate calls</span>
        <Switch checked labelledBy="lbl" onChange={vi.fn()} />
      </>,
    );
    expect(screen.getByRole("switch", { name: "Translate calls" })).toBeDefined();
  });
});
