import { loadDeviceId, type DeviceIdStore } from "./device-id.ts";

jest.mock("expo-crypto", () => ({ randomUUID: () => "fixed-uuid" }));
jest.mock("expo-secure-store", () => ({}));

function store(initial?: string): DeviceIdStore & { saved: Map<string, string> } {
  const saved = new Map<string, string>(initial ? [["samesay.device", initial]] : []);
  return {
    saved,
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => {
      saved.set(key, value);
    },
  };
}

describe("loadDeviceId", () => {
  it("makes an id once and keeps it", () => {
    const s = store();
    const id = loadDeviceId(s, () => "abc");
    expect(id).toBe("ios-abc");
    expect(loadDeviceId(s, () => "other")).toBe("ios-abc");
  });

  it("replaces a saved id that isn't valid", () => {
    expect(loadDeviceId(store("bad id!"), () => "new")).toBe("ios-new");
  });

  it("uses expo-crypto by default", () => {
    expect(loadDeviceId(store())).toBe("ios-fixed-uuid");
  });
});
