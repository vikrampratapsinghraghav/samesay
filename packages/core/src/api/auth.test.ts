import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createSupabaseAuth, plainAuthMessage } from "./auth.ts";

/** Just enough of supabase.auth: every call answers with the given error. */
function fakeSupabase(error: { message: string } | null, thrown?: Error) {
  const answer = () => (thrown ? Promise.reject(thrown) : Promise.resolve({ data: {}, error }));
  return {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
      signInWithOtp: answer,
      verifyOtp: answer,
      signOut: answer,
    },
  } as unknown as SupabaseClient;
}

describe("plainAuthMessage", () => {
  it.each([
    ["Failed to fetch", "No internet"],
    ["Load failed", "No internet"],
    ["Unsupported phone provider", "Phone sign-in isn't working right now"],
    ["For security purposes, you can only request this after 47 seconds.", "Too many tries"],
    ["Email rate limit exceeded", "Too many tries"],
    ["Invalid phone number format (E.164 required)", "That number doesn't look right"],
    ["Token has expired or is invalid", "That code didn't work"],
    ["Something odd from the server", "Something went wrong"],
  ])("turns %j into plain words", (raw, plain) => {
    expect(plainAuthMessage(raw)).toContain(plain);
  });
});

describe("createSupabaseAuth", () => {
  it("never shows Supabase's own error text", async () => {
    const auth = createSupabaseAuth(fakeSupabase({ message: "Unsupported phone provider" }));
    await expect(auth.sendCode("+998901234567")).rejects.toThrow(
      /Phone sign-in isn't working right now/,
    );
  });

  it("explains a request that couldn't go out at all", async () => {
    const auth = createSupabaseAuth(fakeSupabase(null, new TypeError("Failed to fetch")));
    await expect(auth.verifyCode("+998901234567", "123456")).rejects.toThrow(/No internet/);
  });
});
