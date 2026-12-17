import { ApiError } from "@samesay/core";
import { waitFor } from "@testing-library/react-native";
import { createFakeCallKit, createFakeMedia, createFakePorts } from "../platform/index.ts";
import { createTestServices, renderAppHook } from "./testing.tsx";
import { useCallBridge } from "./use-call-bridge.ts";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

async function setup(services = createTestServices()) {
  const fake = createFakeCallKit();
  const fakeMedia = createFakeMedia();
  const ports = createFakePorts({ calls: { media: fakeMedia.media, callKit: fake.callKit } });
  await renderAppHook(useCallBridge, { services, ports });
  return { ...fake, systemAudio: fakeMedia.systemAudio, services };
}

describe("useCallBridge", () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it("rings an incoming call once, then answers it from CallKit and opens the call", async () => {
    const { log, emit, services } = await setup();
    const call = services.mock.simulateIncomingCall("video");
    await waitFor(() => {
      expect(log).toContainEqual(expect.objectContaining({ kind: "incoming", id: call.id }));
    });
    const ring = log.find((r) => r.kind === "incoming");
    expect(ring).toMatchObject({ video: true });
    expect(ring && "name" in ring ? ring.name : "").not.toBe("");
    emit({ type: "answer", callId: call.id });
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith({ pathname: "/call/[id]", params: { id: call.id } });
    });
    expect((await services.api.getCall(call.id)).state).toBe("accepted");
    expect(log.filter((r) => r.kind === "incoming")).toHaveLength(1);
    expect(log.some((r) => r.kind === "ended")).toBe(false);
  });

  // CallKit owns the audio session; WebRTC must start and stop with it or the call is silent.
  it("hands CallKit's audio session to the call media", async () => {
    const { emit, systemAudio } = await setup();
    emit({ type: "audio", active: true });
    emit({ type: "audio", active: false });
    expect(systemAudio).toEqual([true, false]);
  });

  it("declines from CallKit and stops ringing", async () => {
    const { log, emit, services } = await setup();
    const decline = jest.spyOn(services.api, "declineCall");
    const call = services.mock.simulateIncomingCall("audio");
    emit({ type: "end", callId: call.id });
    // Naming this phone keeps the backend from sending it a stop push (a ghost call).
    await waitFor(() => {
      expect(decline).toHaveBeenCalledWith(call.id, services.deviceId());
    });
    await waitFor(async () => {
      expect((await services.api.getCall(call.id)).state).toBe("declined");
    });
    await waitFor(() => {
      expect(log).toContainEqual({ kind: "ended", id: call.id, reason: "remote" });
    });
  });

  it("says why answering failed", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const services = createTestServices();
    jest
      .spyOn(services.api, "answerCall")
      .mockRejectedValue(new ApiError({ status: 409, code: "CONFLICT", message: "taken" }));
    const { log, emit } = await setup(services);
    emit({ type: "answer", callId: "55555555-5555-4555-8555-555555555555" });
    await waitFor(() => {
      expect(log).toContainEqual({
        kind: "ended",
        id: "55555555-5555-4555-8555-555555555555",
        reason: "answered-elsewhere",
      });
    });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("marks your outgoing call connected when they answer, and ignores a hang-up of an ended call", async () => {
    const { log, emit, services } = await setup();
    const [chat] = await services.api.listConversations();
    const call = await services.api.startCall(chat?.id ?? "", "audio");
    // They pick up (the mock would after 2 s).
    await services.api.answerCall(call.id, "their-phone");
    await waitFor(() => {
      expect(log).toContainEqual({ kind: "connected", id: call.id });
    });
    await services.api.endCall(call.id);
    emit({ type: "end", callId: call.id });
    await waitFor(() => {
      expect(log).toContainEqual({ kind: "ended", id: call.id, reason: "remote" });
    });
  });

  it("stays quiet when hanging up fails for an unexpected reason", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "getCall")
      .mockRejectedValue(new ApiError({ status: 500, code: "INTERNAL", message: "boom" }));
    const { emit } = await setup(services);
    emit({ type: "end", callId: "55555555-5555-4555-8555-555555555555" });
    await waitFor(() => {
      expect(services.api.getCall).toHaveBeenCalled();
    });
  });
});
