import type { AuthVerifier } from "../../domain/guards.js";
import type { TokenVerifier } from "../../services/supabase-token.js";

/**
 * The app's sign-in check: a Supabase token becomes a principal for `requireAuth`.
 * Anonymous Supabase sign-ins are guests. Errors pass through, so the guard fails closed (503).
 */
export function createSignInCheck(tokens: TokenVerifier): AuthVerifier {
  return {
    async verify(token) {
      const owner = await tokens.verify(token);
      if (!owner) return null;
      return { userId: owner.userId, kind: owner.isAnonymous ? "guest" : "user" };
    },
  };
}
