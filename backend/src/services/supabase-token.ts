import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";

/** Who a valid Supabase access token belongs to. */
export interface TokenOwner {
  userId: string;
  isAnonymous: boolean;
}

export interface TokenVerifier {
  /** Resolves the owner, or `null` for a bad token. Rejects when it can't tell (keys unreachable). */
  verify(token: string): Promise<TokenOwner | null>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Errors that mean "this token is no good", as opposed to "couldn't check it".
const BAD_TOKEN = [
  errors.JWTExpired,
  errors.JWTClaimValidationFailed,
  errors.JWTInvalid,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JWKSNoMatchingKey,
];

/** Supabase's published signing keys, cached by jose and refetched when an unknown key id shows up. */
export function supabaseSigningKeys(supabaseUrl: string, timeoutMs: number): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL("/auth/v1/.well-known/jwks.json", supabaseUrl), {
    timeoutDuration: timeoutMs,
  });
}

/**
 * Checks Supabase access tokens locally: asymmetric signature only (no shared-secret HS256),
 * this project's issuer, the "authenticated" audience, not expired, and a user id as subject.
 */
export function createSupabaseTokenVerifier({
  supabaseUrl,
  keys,
}: {
  supabaseUrl: string;
  keys: JWTVerifyGetKey;
}): TokenVerifier {
  const issuer = new URL("/auth/v1", supabaseUrl).href;
  return {
    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, keys, {
          issuer,
          audience: "authenticated",
          algorithms: ["ES256", "RS256"],
          clockTolerance: 30,
          requiredClaims: ["exp", "sub"],
        });
        if (typeof payload.sub !== "string" || !UUID.test(payload.sub)) return null;
        return { userId: payload.sub, isAnonymous: payload["is_anonymous"] === true };
      } catch (err) {
        if (BAD_TOKEN.some((type) => err instanceof type)) return null;
        throw err;
      }
    },
  };
}
