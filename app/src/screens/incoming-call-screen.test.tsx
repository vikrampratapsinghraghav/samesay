import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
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

  it("says why answering failed", async () => {
    const services = mockServices();
    const call = services.mock.simulateIncomingCall();
    vi.spyOn(services.api, "answerCall").mockRejectedValue(
      new ApiError({ status: 409, code: "CONFLICT", message: "Answered on another phone" }),
    );
    renderWithServices(<IncomingCallScreen />, {
      services,
      route: { screen: "incoming-call", params: { callId: call.id } },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Answered on another phone");
  });

  it("reacts at once while answering: Answering…, and neither button takes another tap", async () => {
    const services = mockServices();
    const call = services.mock.simulateIncomingCall();
    vi.spyOn(services.api, "answerCall").mockReturnValue(new Promise(() => undefined));
    const decline = vi.spyOn(services.api, "declineCall");
    renderWithServices(<IncomingCallScreen />, {
      services,
      route: { screen: "incoming-call", params: { callId: call.id } },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Accept" }));
    const answering = await screen.findByRole("button", { name: "Answering…" });
    expect(answering.hasAttribute("disabled")).toBe(true);
    const declineButton = screen.getByRole("button", { name: "Decline" });
    expect(declineButton.hasAttribute("disabled")).toBe(true);
    fireEvent.click(declineButton);
    expect(decline).not.toHaveBeenCalled();
  });
});
