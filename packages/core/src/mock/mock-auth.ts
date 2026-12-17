import { authError, type Auth } from "../api/auth.ts";
import { ME } from "./mock-data.ts";

/** Pretend sign-in for mock mode: any 6-digit code works, except 000000 (to see the error). */
export function createMockAuth(): Auth {
  let signedIn = true;
  const listeners = new Set<(userId: string | null) => void>();
  const set = (on: boolean) => {
    signedIn = on;
    for (const listener of listeners) listener(on ? ME.id : null);
  };
  return {
    userId: () => (signedIn ? ME.id : null),
    onChange: (listener) => {
      listeners.add(listener);
      listener(signedIn ? ME.id : null);
      return () => {
        listeners.delete(listener);
      };
    },
    getToken: () => Promise.resolve(signedIn ? "mock-token" : null),
    refreshToken: () => Promise.resolve(signedIn ? "mock-token" : null),
    sendCode: () => Promise.resolve(),
    verifyCode: (_phone, code) => {
      if (!/^\d{6}$/.test(code) || code === "000000") {
        return Promise.reject(authError("That code didn't work. Check the text and try again."));
      }
      set(true);
      return Promise.resolve();
    },
    signOut: () => {
      set(false);
      return Promise.resolve();
    },
  };
}
