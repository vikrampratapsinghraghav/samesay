import * as SecureStore from "expo-secure-store";

/** A small async key-value store. Supabase keeps the session in it. */
export type KeyValueStore = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

/** The parts of expo-secure-store used here (so tests can pass a fake Keychain). */
export type Keychain = Pick<
  typeof SecureStore,
  "getItemAsync" | "setItemAsync" | "deleteItemAsync"
>;

/** Keychain items are kept well under the size iOS handles comfortably; longer values are split. */
const CHUNK = 1800;
const countKey = (key: string) => `${key}.chunks`;
const chunkKey = (key: string, i: number) => `${key}.${String(i)}`;
/** Keychain keys allow only letters, digits, ".", "-" and "_". */
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, "_");

/**
 * Session tokens live only in the Keychain (mobile-architecture.md §3), readable after the first
 * unlock so a VoIP push can wake the app on a locked phone and still sign the requests.
 */
export function createSecureStore(keychain: Keychain = SecureStore): KeyValueStore {
  const options = {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  };
  const removeChunks = async (key: string) => {
    const count = Number((await keychain.getItemAsync(countKey(key), options)) ?? "0");
    for (let i = 0; i < count; i += 1) await keychain.deleteItemAsync(chunkKey(key, i), options);
    await keychain.deleteItemAsync(countKey(key), options);
  };
  return {
    getItem: async (raw) => {
      const key = safe(raw);
      const count = Number((await keychain.getItemAsync(countKey(key), options)) ?? "0");
      if (!count) return null;
      const parts: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const part = await keychain.getItemAsync(chunkKey(key, i), options);
        if (part === null) return null;
        parts.push(part);
      }
      return parts.join("");
    },
    setItem: async (raw, value) => {
      const key = safe(raw);
      await removeChunks(key);
      const count = Math.max(1, Math.ceil(value.length / CHUNK));
      for (let i = 0; i < count; i += 1) {
        await keychain.setItemAsync(
          chunkKey(key, i),
          value.slice(i * CHUNK, (i + 1) * CHUNK),
          options,
        );
      }
      await keychain.setItemAsync(countKey(key), String(count), options);
    },
    removeItem: async (raw) => {
      await removeChunks(safe(raw));
    },
  };
}

/** An in-memory store with the same behaviour (tests, mock mode). */
export function createMemoryStore(): KeyValueStore {
  const items = new Map<string, string>();
  return {
    getItem: (key) => Promise.resolve(items.get(key) ?? null),
    setItem: (key, value) => {
      items.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      items.delete(key);
      return Promise.resolve();
    },
  };
}
