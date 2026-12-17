import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Icon } from "./icon.tsx";

afterEach(cleanup);

describe("Icon", () => {
  it("is hidden from screen readers when decorative", () => {
    const { container } = render(<Icon name="phone" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("role")).toBeNull();
  });

  it("is announced with its label when it has one", () => {
    render(<Icon name="warning" label="Not sent" />);
    const svg = screen.getByRole("img", { name: "Not sent" });
    expect(svg.getAttribute("aria-hidden")).toBeNull();
  });

  it("defaults to 24px and takes the size it is given", () => {
    const { container, rerender } = render(<Icon name="chat" />);
    expect(container.querySelector("svg")?.getAttribute("width")).toBe("24");
    rerender(<Icon name="chat" size={26} />);
    expect(container.querySelector("svg")?.getAttribute("width")).toBe("26");
  });

  it("draws a different shape for each weight", () => {
    const { container, rerender } = render(<Icon name="chat" />);
    const regular = container.innerHTML;
    rerender(<Icon name="chat" weight="fill" />);
    const fill = container.innerHTML;
    rerender(<Icon name="chat" weight="duotone" />);
    expect(new Set([regular, fill, container.innerHTML]).size).toBe(3);
  });

  it("uses the current text colour", () => {
    const { container } = render(<Icon name="send" />);
    expect(container.querySelector("svg")?.getAttribute("fill")).toBe("currentColor");
  });
});
