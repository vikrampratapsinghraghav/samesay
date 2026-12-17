import { createVoiceRecorder, isMicDenied, MicDeniedError } from "./voice-recorder.ts";

jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(),
  setAudioModeAsync: jest.fn(),
  useAudioRecorder: jest.fn(),
}));

function engine(uri: string | null = "file:///voice.m4a") {
  return {
    prepareToRecordAsync: jest.fn(() => Promise.resolve()),
    record: jest.fn(),
    stop: jest.fn(() => Promise.resolve()),
    uri,
  };
}
const granted = () => Promise.resolve({ granted: true } as never);
const denied = () => Promise.resolve({ granted: false } as never);
const mode = jest.fn(() => Promise.resolve());

describe("createVoiceRecorder", () => {
  it("records and hands back an m4a file", async () => {
    const e = engine();
    const recorder = createVoiceRecorder(e, granted, mode);
    await recorder.start();
    expect(e.record).toHaveBeenCalled();
    expect(await recorder.stop()).toEqual({
      uri: "file:///voice.m4a",
      name: "voice.m4a",
      type: "audio/mp4",
    });
  });

  it("refuses without microphone permission", async () => {
    const e = engine();
    const recorder = createVoiceRecorder(e, denied, mode);
    const error: unknown = await recorder.start().catch((reason: unknown) => reason);
    expect(isMicDenied(error)).toBe(true);
    expect(e.record).not.toHaveBeenCalled();
  });

  it("fails when the recording has no file", async () => {
    const recorder = createVoiceRecorder(engine(null), granted, mode);
    await expect(recorder.stop()).rejects.toThrow("no file");
  });

  it("cancel stops without throwing", () => {
    const e = engine();
    e.stop.mockRejectedValueOnce(new Error("not recording"));
    createVoiceRecorder(e, granted, mode).cancel();
    expect(e.stop).toHaveBeenCalled();
    expect(isMicDenied(new MicDeniedError())).toBe(true);
    expect(isMicDenied(new Error("x"))).toBe(false);
  });
});
