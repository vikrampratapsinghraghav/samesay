import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { createFakeRecorder } from "../lib/recorder.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { SetupScreen } from "./setup-screen.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function startRecording() {
  fireEvent.click(await screen.findByRole("button", { name: "Start recording" }));
  await screen.findByRole("button", { name: "Stop recording" });
}

describe("SetupScreen: recording your voice", () => {
  it("asks for consent before recording", async () => {
    renderWithServices(<SetupScreen />);
    expect(await screen.findByText(/makes a copy of your voice/)).toBeDefined();
  });

  it("needs 30 seconds, then uploads the recording", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const services = mockServices();
    const upload = vi.spyOn(services.api, "uploadVoice");
    renderWithServices(<SetupScreen />, { services });
    await startRecording();
    const stop = screen.getByRole("button", { name: "Stop recording" });
    expect(stop.hasAttribute("disabled")).toBe(true);
    expect(screen.getByText(/at least 30 seconds/)).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(stop.hasAttribute("disabled")).toBe(false);
    fireEvent.click(stop);
    expect(await screen.findByText(/making your voice/)).toBeDefined();
    expect(upload).toHaveBeenCalledOnce();
    expect(upload.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
  });

  it("explains a refused microphone", async () => {
    const services = { ...mockServices(), recorder: createFakeRecorder({ denied: true }) };
    renderWithServices(<SetupScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: "Start recording" }));
    expect((await screen.findByRole("alert")).textContent).toContain("microphone");
  });

  it("says why the upload failed and lets you try again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const services = mockServices();
    vi.spyOn(services.api, "uploadVoice").mockRejectedValue(
      new ApiError({
        status: 503,
        code: "SERVICE_UNAVAILABLE",
        message: "Voice cloning isn't available yet",
      }),
    );
    renderWithServices(<SetupScreen />, { services });
    await startRecording();
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Voice cloning isn't available yet",
    );
    expect(screen.getByRole("button", { name: "Record again" })).toBeDefined();
  });

  it("lets you delete a voice you already have", async () => {
    const services = mockServices();
    const remove = vi.spyOn(services.api, "deleteVoice");
    renderWithServices(<SetupScreen />, { services });
    fireEvent.click(await screen.findByRole("button", { name: "Delete my voice" }));
    expect(await screen.findByRole("button", { name: "Start recording" })).toBeDefined();
    expect(remove).toHaveBeenCalledOnce();
  });

  it("leaves out the voice for guests and when voice cloning is off", async () => {
    const services = mockServices();
    vi.spyOn(services.api, "getFeatures").mockResolvedValue({
      calls: true,
      translation: true,
      voiceCloning: false,
    });
    renderWithServices(<SetupScreen />, { services });
    expect(await screen.findByRole("button", { name: "Continue" })).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Your voice" })).toBeNull();
    });
  });
});
