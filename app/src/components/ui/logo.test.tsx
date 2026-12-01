import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Logo } from "./logo.tsx";

afterEach(cleanup);

describe("Logo", () => {
  it("is one image named Samesay", () => {
    render(<Logo />);
    const logo = screen.getByRole("img", { name: "Samesay" });
    expect(logo.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the lowercase wordmark", () => {
    render(<Logo />);
    expect(screen.getByText("samesay")).toBeDefined();
  });
});
