import { act } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import {
  createFakePorts,
  createFakeRecorder,
  type VoiceRecorder,
} from "../../../platform/index.ts";
import { useVoiceRecording } from "./use-voice-recording.ts";

function setup(recorder: VoiceRecorder = createFakeRecorder()) {
  const services = createTestServices({ newAccount: true });
  const ports = createFakePorts({ useVoiceRecorder: () => recorder });
  return { services, ports };
}

describe("useVoiceRecording", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("stops by itself at three minutes and uploads", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
    const { services, ports } = setup();
    const upload = jest.spyOn(services.api, "uploadVoice");
    const { result } = await renderAppHook(() => useVoiceRecording(), { services, ports });
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    expect(result.current.step).toBe("recording");
    await act(async () => {
      jest.advanceTimersByTime(181_000);
      await Promise.resolve();
    });
    expect(upload).toHaveBeenCalled();
  });

  it("frees the microphone when you leave mid-recording", async () => {
    const recorder = { ...createFakeRecorder(), cancel: jest.fn() };
    const { services, ports } = setup(recorder);
    const { result, unmount } = await renderAppHook(() => useVoiceRecording(), { services, ports });
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    await unmount();
    expect(recorder.cancel).toHaveBeenCalled();
  });

  it("fails when the recording can't be read", async () => {
    const recorder = { ...createFakeRecorder(), stop: () => Promise.reject(new Error("no file")) };
    const { services, ports } = setup(recorder);
    const { result } = await renderAppHook(() => useVoiceRecording(), { services, ports });
    await act(async () => {
      result.current.start();
      await Promise.resolve();
    });
    await act(async () => {
      result.current.stop();
      await Promise.resolve();
    });
    expect(result.current.step).toBe("failed");
  });
});
