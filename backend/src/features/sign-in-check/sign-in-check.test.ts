import { describe, expect, it } from "vitest";
import type { TokenOwner, TokenVerifier } from "../../services/supabase-token.js";
import { createSignInCheck } from "./sign-in-check.js";

const tokens = (answer: TokenOwner | null): TokenVerifier => ({
  verify: () => Promise.resolve(answer),
});

describe("sign-in check", () => {
  it("a signed-in person becomes a user principal", async () => {
    const check = createSignInCheck(tokens({ userId: "u1", isAnonymous: false }));
    await expect(check.verify("t")).resolves.toEqual({ userId: "u1", kind: "user" });
  });

  it("an anonymous sign-in becomes a guest principal", async () => {
    const check = createSignInCheck(tokens({ userId: "g1", isAnonymous: true }));
    await expect(check.verify("t")).resolves.toEqual({ userId: "g1", kind: "guest" });
  });

  it("a bad token stays refused", async () => {
    await expect(createSignInCheck(tokens(null)).verify("t")).resolves.toBeNull();
  });

  it("when the token can't be checked, it rejects so the guard answers 503", async () => {
    const down: TokenVerifier = { verify: () => Promise.reject(new Error("keys unreachable")) };
    await expect(createSignInCheck(down).verify("t")).rejects.toThrow("keys unreachable");
  });
});
