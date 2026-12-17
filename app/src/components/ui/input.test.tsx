import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Input } from "./input.tsx";

afterEach(cleanup);

describe("Input", () => {
  it("passes typing through", () => {
    const onChange = vi.fn();
    render(<Input aria-label="Your name" onChange={onChange} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Your name" }), {
      target: { value: "Vikram" },
    });
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("is a search box in the search variant", () => {
    render(<Input variant="search" aria-label="Search" placeholder="Name or phone number" />);
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeDefined();
  });
});
