import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CallScreen } from "./call-screen.tsx";

afterEach(cleanup);

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("CallScreen", () => {
  it("video: name, timer, your video and captions on by default", () => {
    render(<CallScreen state="video" />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByText("12:04")).toBeDefined();
    expect(screen.getByRole("img", { name: "Your video" })).toBeDefined();
    expect(screen.getByText("How are the children? Is everyone well?")).toBeDefined();
    expect(screen.getByText("Bolalar qalay? Hammasi yaxshimi?").getAttribute("lang")).toBe("uz");
    expect(pressed("Captions")).toBe("true");
    expect(screen.getByRole("button", { name: "End call" })).toBeDefined();
  });

  it("video: turning captions off hides the caption", () => {
    render(<CallScreen state="video" />);
    fireEvent.click(screen.getByRole("button", { name: "Captions" }));
    expect(pressed("Captions")).toBe("false");
    expect(screen.queryByText("How are the children? Is everyone well?")).toBeNull();
  });

  it("video-camera-off: your tile says the camera is off", () => {
    render(<CallScreen state="video-camera-off" />);
    expect(screen.getByRole("img", { name: "Your camera is off" })).toBeDefined();
    expect(pressed("Camera off")).toBe("true");
  });

  it("video-reconnecting: shows the reconnecting banner", () => {
    render(<CallScreen state="video-reconnecting" />);
    expect(screen.getByRole("status").textContent).toContain("Reconnecting…");
  });

  it("video-translation-off: replaces the caption with a notice", () => {
    render(<CallScreen state="video-translation-off" />);
    expect(screen.getByRole("status").textContent).toContain(
      "Translation is off. You hear the original.",
    );
    expect(screen.queryByText("How are the children? Is everyone well?")).toBeNull();
  });

  it("voice: status, your caption and voice controls", () => {
    render(<CallScreen state="voice" />);
    expect(screen.getByText("04:31 · translating")).toBeDefined();
    expect(screen.getByText("We'll come in March, inshallah.")).toBeDefined();
    expect(pressed("Speaker")).toBe("true");
    expect(pressed("Translation")).toBe("true");
    expect(screen.queryByRole("button", { name: "Flip camera" })).toBeNull();
  });

  it("voice-reconnecting: shows the reconnecting banner", () => {
    render(<CallScreen state="voice-reconnecting" />);
    expect(screen.getByRole("status").textContent).toContain("Reconnecting…");
  });

  it("voice-ended: says the call ended and has no call controls", () => {
    render(<CallScreen state="voice-ended" />);
    expect(screen.getByRole("status").textContent).toBe("Call ended · 04:31");
    expect(screen.queryByRole("group", { name: "Call controls" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to chat" })).toBeDefined();
  });
});
