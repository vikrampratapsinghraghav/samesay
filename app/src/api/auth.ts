import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./errors.ts";
import { ME } from "./mock-data.ts";

/** Sign-in for the app (docs/api/API.md "Sign-in"): phone code or guest, through Supabase Auth. */
export type Auth = {
  /** The signed-in user's id, or null. */
  userId: () => string | null;
  getToken: () => Promise<string | null>;
  /** Refreshes the session after a 401; null when that fails (sign in again). */
  refreshToken: () => Promise<string | null>;
  sendCode: (phone: string) => Promise<void>;
  verifyCode: (phone: string, code: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
};

const authError = (message: string) => new ApiError({ status: 400, code: "AUTH", message });

/** Supabase Auth: phone one-time code, or anonymous sign-in for guests. */
export function createSupabaseAuth(supabase: SupabaseClient): Auth {
  let userId: string | null = null;
  void supabase.auth.getSession().then(({ data }) => {
    userId = data.session?.user.id ?? null;
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    userId = session?.user.id ?? null;
  });
  const check = (error: { message: string } | null) => {
    if (error) throw authError(error.message);
  };
  return {
    userId: () => userId,
    getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    refreshToken: async () =>
      (await supabase.auth.refreshSession()).data.session?.access_token ?? null,
    sendCode: async (phone) => {
      check((await supabase.auth.signInWithOtp({ phone })).error);
    },
    verifyCode: async (phone, token) => {
      check((await supabase.auth.verifyOtp({ phone, token, type: "sms" })).error);
    },
    signInAsGuest: async () => {
      check((await supabase.auth.signInAnonymously()).error);
    },
    signOut: async () => {
      check((await supabase.auth.signOut()).error);
    },
  };
}

/** Pretend sign-in for mock mode: any 6-digit code works, except 000000 (to see the error). */
export function createMockAuth(): Auth {
  let signedIn = true;
  return {
    userId: () => (signedIn ? ME.id : null),
    getToken: () => Promise.resolve(signedIn ? "mock-token" : null),
    refreshToken: () => Promise.resolve(signedIn ? "mock-token" : null),
    sendCode: () => Promise.resolve(),
    verifyCode: (_phone, code) => {
      if (!/^\d{6}$/.test(code) || code === "000000") {
        return Promise.reject(authError("That code didn't work. Check the text and try again."));
      }
      signedIn = true;
      return Promise.resolve();
    },
    signInAsGuest: () => {
      signedIn = true;
      return Promise.resolve();
    },
    signOut: () => {
      signedIn = false;
      return Promise.resolve();
    },
  };
}
