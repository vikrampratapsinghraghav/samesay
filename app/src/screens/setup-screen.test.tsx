import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SetupScreen } from "./setup-screen.tsx";

afterEach(cleanup);

describe("SetupScreen", () => {
  it("shows the language and the recording in progress", () => {
    render(<SetupScreen />);
    expect(screen.getByRole("button", { name: "I speak" }).textContent).toBe("English");
    expect(screen.getByRole("status").textContent).toContain("Recording");
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeDefined();
  });

  it("says the voice is saved", () => {
    render(<SetupScreen state="saved" />);
    expect(screen.getByRole("status").textContent).toContain("Saved");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDefined();
  });

  it("explains a blocked microphone and offers a way on", () => {
    render(<SetupScreen state="mic-denied" />);
    expect(screen.getByRole("alert").textContent).toContain("microphone");
    expect(screen.getByRole("button", { name: "Skip, use a standard voice" })).toBeDefined();
  });
});
