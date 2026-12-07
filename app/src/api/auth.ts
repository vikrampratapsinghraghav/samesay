import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./errors.ts";
import { ME } from "./mock-data.ts";

/** Sign-in for the app (docs/api/API.md "Sign-in"): phone code, through Supabase Auth. */
export type Auth = {
  /** The signed-in user's id, or null. */
  userId: () => string | null;
  getToken: () => Promise<string | null>;
  /** Refreshes the session after a 401; null when that fails (sign in again). */
  refreshToken: () => Promise<string | null>;
  sendCode: (phone: string) => Promise<void>;
  verifyCode: (phone: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const authError = (message: string) => new ApiError({ status: 400, code: "AUTH", message });

/** What to show for a Supabase Auth failure: plain words, never the raw server text. */
export function plainAuthMessage(raw: string): string {
  if (/failed to fetch|load failed|network/i.test(raw))
    return "No internet. Connect to Wi-Fi or mobile data, then try again.";
  if (/phone provider|sms provider/i.test(raw))
    return "Phone sign-in isn't working right now. Try again in a few minutes.";
  if (/rate limit|too many|security purposes/i.test(raw))
    return "Too many tries. Wait a minute, then try again.";
  if (/phone/i.test(raw)) return "That number doesn't look right. Check it and try again.";
  if (/token|otp|code/i.test(raw))
    return "That code didn't work or has run out. Check it, or send a new code.";
  return "Something went wrong. Try again.";
}

/** Supabase Auth: phone one-time code. (Guest sign-in is off for now; the backend still supports it.) */
export function createSupabaseAuth(supabase: SupabaseClient): Auth {
  let userId: string | null = null;
  void supabase.auth.getSession().then(({ data }) => {
    userId = data.session?.user.id ?? null;
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    userId = session?.user.id ?? null;
  });
  const check = (error: { message: string } | null) => {
    if (error) throw authError(plainAuthMessage(error.message));
  };
  // A request that never got out (offline) rejects instead of returning an error.
  const call = async <T extends { error: { message: string } | null }>(
    request: () => Promise<T>,
  ) => {
    let answer: T;
    try {
      answer = await request();
    } catch (reason) {
      throw authError(plainAuthMessage(reason instanceof Error ? reason.message : ""));
    }
    check(answer.error);
  };
  return {
    userId: () => userId,
    getToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    refreshToken: async () =>
      (await supabase.auth.refreshSession()).data.session?.access_token ?? null,
    sendCode: async (phone) => {
      await call(() => supabase.auth.signInWithOtp({ phone }));
    },
    verifyCode: async (phone, token) => {
      await call(() => supabase.auth.verifyOtp({ phone, token, type: "sms" }));
    },
    signOut: async () => {
      await call(() => supabase.auth.signOut());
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
    signOut: () => {
      signedIn = false;
      return Promise.resolve();
    },
  };
}
