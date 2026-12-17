import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockServices, renderWithServices } from "../test/services.tsx";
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

  it("never shows raw error text when checking fails", async () => {
    const services = mockServices();
    vi.spyOn(services.auth, "verifyCode").mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderWithServices(<EnterCodeScreen />, {
      services,
      route: { screen: "enter-code", params: { phone: "+998901234567" } },
    });
    fireEvent.paste(screen.getByRole("textbox", { name: "Digit 1 of 6" }), {
      clipboardData: { getData: () => "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toContain("Failed to fetch");
    expect(alert.textContent).toContain("didn't work");
  });
});
