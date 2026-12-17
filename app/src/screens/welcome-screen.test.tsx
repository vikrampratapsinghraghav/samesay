import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WelcomeScreen } from "./welcome-screen.tsx";

afterEach(cleanup);

describe("WelcomeScreen", () => {
  it("says what Samesay does and offers one primary way in", () => {
    render(<WelcomeScreen />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Talk in your language. They hear theirs." }),
    ).toBeDefined();
    expect(screen.getByRole("img", { name: "Samesay" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Get started" })).toBeDefined();
    expect(screen.getByRole("button", { name: "I have an account" })).toBeDefined();
  });
});
