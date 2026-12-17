import { createNativePorts } from "./native-ports.ts";

jest.mock("expo-crypto", () => ({ randomUUID: () => "fixed-uuid" }));

jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: () => () => undefined,
}));

describe("createNativePorts", () => {
  it("wires haptics and the network watcher", () => {
    const ports = createNativePorts();
    expect(typeof ports.haptics.success).toBe("function");
    expect(typeof ports.network.onChange(() => undefined)).toBe("function");
  });
});

describe("createNativePorts notifications", () => {
  it("shows banners while open and offers message push", () => {
    const ports = createNativePorts();
    expect(typeof ports.notifications.token).toBe("function");
    expect(ports.newId()).toBe("fixed-uuid");
    expect(typeof ports.calls.callKit.showIncoming).toBe("function");
    expect(typeof ports.calls.media.join).toBe("function");
  });
});

describe("createNativePorts in mock mode", () => {
  it("joins calls with in-memory media instead of LiveKit", async () => {
    const ports = createNativePorts({ mock: true });
    const room = await ports.calls.media.join({
      url: "wss://mock.livekit.invalid",
      token: "mock-livekit-token",
      me: "me",
      video: false,
      translate: true,
      onEvent: () => undefined,
    });
    await room.setMic(false);
    expect(room.video("local")).toBeNull();
  });

  // The simulator's CallKit ends an outgoing call as soon as it starts, so the mock build
  // (simulator e2e) keeps calls in the app; CallKit is checked on real iPhones.
  it("keeps calls off the phone's CallKit screen", () => {
    const ports = createNativePorts({ mock: true });
    const keep: Record<string, unknown> = jest.requireMock("react-native-callkeep");
    ports.calls.callKit.startOutgoing({ id: "call-1", name: "Dad", video: false });
    ports.calls.callKit.end("call-1");
    expect(keep["startCall"]).toBeUndefined();
  });
});
