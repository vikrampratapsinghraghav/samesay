import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithServices } from "../test/services.tsx";
import { SetupScreen } from "./setup-screen.tsx";

afterEach(cleanup);

describe("SetupScreen", () => {
  it("shows the language and the recording in progress", () => {
    renderWithServices(<SetupScreen state="recording" />);
    expect(screen.getByRole("button", { name: "I speak" }).textContent).toBe("English");
    expect(screen.getByRole("status").textContent).toContain("Recording");
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeDefined();
  });

  it("says the voice is saved", () => {
    renderWithServices(<SetupScreen state="saved" />);
    expect(screen.getByRole("status").textContent).toContain("Saved");
    expect(screen.getByRole("button", { name: "Continue" })).toBeDefined();
  });

  it("explains a blocked microphone and offers a way on", () => {
    renderWithServices(<SetupScreen state="mic-denied" />);
    expect(screen.getByRole("alert").textContent).toContain("microphone");
    expect(screen.getByRole("button", { name: "Skip, use a standard voice" })).toBeDefined();
  });

  it("gives the text to read aloud in the language you picked", async () => {
    renderWithServices(<SetupScreen />, { route: { screen: "setup" } });
    expect(await screen.findByText(/Good morning/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "I speak" }));
    fireEvent.click(screen.getByRole("button", { name: "Oʻzbekcha" }));
    expect(await screen.findByText(/Xayrli tong/)).toBeDefined();
    expect(screen.queryByText(/Good morning/)).toBeNull();
  });
});
