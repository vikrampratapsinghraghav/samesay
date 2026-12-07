import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices } from "../test/services.tsx";
import { SignInScreen } from "./sign-in-screen.tsx";

afterEach(cleanup);

describe("SignInScreen", () => {
  it("asks for the phone number", () => {
    renderWithServices(<SignInScreen state="default" />);
    expect(screen.getByRole("heading", { name: "Your phone number" })).toBeDefined();
    expect(screen.getByLabelText("Phone number")).toBeDefined();
    expect(screen.getByRole("button", { name: "Send code" })).toBeDefined();
  });

  it("offers phone sign-in only, no guest option", () => {
    renderWithServices(<SignInScreen />);
    expect(screen.queryByRole("button", { name: /guest/i })).toBeNull();
  });

  it("shows Sending… while the code goes out", () => {
    renderWithServices(<SignInScreen state="sending" />);
    expect(screen.getByRole("button", { name: "Sending…" })).toHaveProperty("disabled", true);
  });

  it("explains an invalid number", () => {
    renderWithServices(<SignInScreen state="invalid" />);
    expect(screen.getByRole("alert").textContent).toContain("too short");
  });

  it("explains having no network", () => {
    renderWithServices(<SignInScreen state="offline" />);
    expect(screen.getByRole("alert").textContent).toContain("No internet");
  });
});
