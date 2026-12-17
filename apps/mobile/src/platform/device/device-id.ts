import { randomUUID } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const KEY = "samesay.device";

export type DeviceIdStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

/**
 * This install's id (`[A-Za-z0-9._-]{1,64}`), sent when answering a call (so other phones stop
 * ringing) and when registering for push. Made once and kept in the Keychain.
 */
export function loadDeviceId(
  store: DeviceIdStore = SecureStore,
  makeId: () => string = randomUUID,
): string {
  const saved = store.getItem(KEY);
  if (saved && /^[A-Za-z0-9._-]{1,64}$/.test(saved)) return saved;
  const id = `ios-${makeId()}`;
  store.setItem(KEY, id);
  return id;
}
