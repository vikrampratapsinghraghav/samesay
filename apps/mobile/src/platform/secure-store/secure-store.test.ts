import { createMemoryStore, createSecureStore, type Keychain } from "./secure-store.ts";

jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
}));

function fakeKeychain() {
  const items = new Map<string, string>();
  const keychain: Keychain = {
    getItemAsync: (key) => Promise.resolve(items.get(key) ?? null),
    setItemAsync: (key, value) => {
      items.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key) => {
      items.delete(key);
      return Promise.resolve();
    },
  };
  return { keychain, items };
}

describe("createSecureStore", () => {
  it("round-trips a long session in chunks with safe keys", async () => {
    const { keychain, items } = fakeKeychain();
    const store = createSecureStore(keychain);
    const value = "x".repeat(4000);
    await store.setItem("sb-abc-auth-token", value);
    expect(await store.getItem("sb-abc-auth-token")).toBe(value);
    expect(items.get("sb-abc-auth-token.chunks")).toBe("3");
    await store.setItem("sb-abc-auth-token", "short");
    expect(items.has("sb-abc-auth-token.2")).toBe(false);
    await store.removeItem("sb-abc-auth-token");
    expect(items.size).toBe(0);
    await store.setItem("odd key/with:chars", "v");
    expect([...items.keys()].every((k) => /^[A-Za-z0-9._-]+$/.test(k))).toBe(true);
  });

  it("reads nothing as null, and a broken chunk set as null", async () => {
    const { keychain, items } = fakeKeychain();
    const store = createSecureStore(keychain);
    expect(await store.getItem("missing")).toBeNull();
    items.set("k.chunks", "2");
    items.set("k.0", "a");
    expect(await store.getItem("k")).toBeNull();
  });
});

describe("createMemoryStore", () => {
  it("keeps values in memory", async () => {
    const store = createMemoryStore();
    await store.setItem("a", "1");
    expect(await store.getItem("a")).toBe("1");
    await store.removeItem("a");
    expect(await store.getItem("a")).toBeNull();
  });
});
