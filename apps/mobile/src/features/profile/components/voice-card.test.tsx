import { act, screen, userEvent } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { createFakePorts, createFakeRecorder } from "../../../platform/index.ts";
import { VoiceCard } from "./voice-card.tsx";

describe("VoiceCard", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("records at least 30 seconds, then uploads", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
    const services = createTestServices({ newAccount: true });
    const upload = jest.spyOn(services.api, "uploadVoice");
    await renderApp(<VoiceCard lang="en" />, { services });
    await userEvent.press(await screen.findByRole("button", { name: "Start recording" }));
    expect(await screen.findByText(/at least 30 seconds/)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Stop recording" })).toBeDisabled();
    await act(() => {
      jest.advanceTimersByTime(31_000);
    });
    await userEvent.press(screen.getByRole("button", { name: "Stop recording" }));
    expect(upload).toHaveBeenCalledWith({
      uri: "file:///voice.m4a",
      name: "voice.m4a",
      type: "audio/mp4",
    });
    expect(await screen.findByText(/making your voice/)).toBeOnTheScreen();
  });

  it("says how to allow the microphone when it's refused", async () => {
    const recorder = createFakeRecorder({ denied: true });
    await renderApp(<VoiceCard lang="en" />, {
      services: createTestServices({ newAccount: true }),
      ports: createFakePorts({ useVoiceRecorder: () => recorder }),
    });
    await userEvent.press(await screen.findByRole("button", { name: "Start recording" }));
    expect(await screen.findByText(/Allow it in Settings/)).toBeOnTheScreen();
  });

  it("deletes a voice you have", async () => {
    const services = createTestServices();
    await renderApp(<VoiceCard lang="en" />, { services });
    await userEvent.press(await screen.findByRole("button", { name: "Delete my voice" }));
    expect(await screen.findByRole("button", { name: "Start recording" })).toBeOnTheScreen();
    expect(await services.api.getVoice()).toBeNull();
  });
});
