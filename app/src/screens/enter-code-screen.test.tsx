import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices } from "../test/services.tsx";
import { EnterCodeScreen } from "./enter-code-screen.tsx";

afterEach(cleanup);

describe("EnterCodeScreen", () => {
  it("shows the number and six boxes, Continue waits for all six", () => {
    renderWithServices(<EnterCodeScreen state="default" />);
    expect(screen.getByText("+971 50 123 4567")).toBeDefined();
    expect(screen.getAllByRole("textbox")).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Continue" })).toHaveProperty("disabled", true);
  });

  it("explains a wrong code", () => {
    renderWithServices(<EnterCodeScreen state="wrong" />);
    expect(screen.getByRole("alert").textContent).toContain("didn't work");
  });

  it("offers a new code when it expired", () => {
    renderWithServices(<EnterCodeScreen state="expired" />);
    expect(screen.getByRole("alert").textContent).toContain("expired");
    expect(screen.getByRole("button", { name: "Send a new code" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("shows Checking… while it checks", () => {
    renderWithServices(<EnterCodeScreen state="sending" />);
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDefined();
  });
});
