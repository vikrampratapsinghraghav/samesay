import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Avatar, tintFor } from "./avatar.tsx";

afterEach(cleanup);

describe("Avatar", () => {
  it("shows the first letter when there is no photo", () => {
    const { container } = render(<Avatar name="mexriniso" />);
    expect(container.textContent).toBe("M");
  });

  it("is decorative unless it has a label", () => {
    const { container } = render(<Avatar name="Dad" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("says online in its label when the person is online", () => {
    render(<Avatar name="Dad" label="Dad" online />);
    expect(screen.getByRole("img", { name: "Dad, online" })).toBeDefined();
  });

  it("uses the photo instead of the letter", () => {
    const { container } = render(<Avatar name="Dad" photo="/dad.jpg" />);
    expect(container.textContent).toBe("");
  });

  it("picks the same tint for the same name, from 8 tints", () => {
    expect(tintFor("Oydin opa")).toBe(tintFor("Oydin opa"));
    const tints = ["A", "B", "C", "D", "E", "F", "G", "H", "Oʻzbek", "James"].map(tintFor);
    for (const tint of tints) {
      expect(tint).toBeGreaterThanOrEqual(1);
      expect(tint).toBeLessThanOrEqual(8);
    }
  });
});
