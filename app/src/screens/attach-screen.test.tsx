import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AttachScreen } from "./attach-screen.tsx";

afterEach(cleanup);

describe("AttachScreen", () => {
  it("shows the chat with the sheet open", () => {
    render(<AttachScreen />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByRole("dialog", { name: "Send" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the photos permission error", () => {
    render(<AttachScreen state="permission-denied" />);
    expect(screen.getByRole("alert").textContent).toContain("can't open your photos");
  });
});
