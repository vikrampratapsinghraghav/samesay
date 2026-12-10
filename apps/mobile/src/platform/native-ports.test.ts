import { createNativePorts } from "./native-ports.ts";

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
