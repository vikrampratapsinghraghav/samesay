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
