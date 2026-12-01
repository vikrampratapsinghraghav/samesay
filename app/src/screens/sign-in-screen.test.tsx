import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SignInScreen } from "./sign-in-screen.tsx";

afterEach(cleanup);

describe("SignInScreen", () => {
  it("asks for the phone number", () => {
    render(<SignInScreen />);
    expect(screen.getByRole("heading", { name: "Your phone number" })).toBeDefined();
    expect(screen.getByLabelText("Phone number")).toBeDefined();
    expect(screen.getByRole("button", { name: "Send code" })).toBeDefined();
  });

  it("shows Sending… while the code goes out", () => {
    render(<SignInScreen state="sending" />);
    expect(screen.getByRole("button", { name: "Sending…" })).toHaveProperty("disabled", true);
  });

  it("explains an invalid number", () => {
    render(<SignInScreen state="invalid" />);
    expect(screen.getByRole("alert").textContent).toContain("too short");
  });

  it("explains having no network", () => {
    render(<SignInScreen state="offline" />);
    expect(screen.getByRole("alert").textContent).toContain("No internet");
  });
});
