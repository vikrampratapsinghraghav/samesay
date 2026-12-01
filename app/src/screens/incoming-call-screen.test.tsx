import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { IncomingCallScreen } from "./incoming-call-screen.tsx";

afterEach(cleanup);

describe("IncomingCallScreen", () => {
  it("video: shows the caller, their language and what you'll hear", () => {
    render(<IncomingCallScreen state="video" />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByText("Video call · speaks Oʻzbekcha")).toBeDefined();
    expect(screen.getByText("You'll hear English")).toBeDefined();
    expect(screen.getByRole("button", { name: "Decline" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Accept" })).toBeDefined();
  });

  it("voice: says it is a voice call", () => {
    render(<IncomingCallScreen state="voice" />);
    expect(screen.getByText("Voice call · speaks Oʻzbekcha")).toBeDefined();
  });

  it("missed: replaces the answer buttons with a call back", () => {
    render(<IncomingCallScreen state="missed" />);
    expect(screen.getByRole("heading", { name: "Missed call from Mexriniso" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Call back" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
  });
});
