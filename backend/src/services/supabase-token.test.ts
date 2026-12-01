import {
  SignJWT,
  createLocalJWKSet,
  errors,
  exportJWK,
  generateKeyPair,
  type JWTVerifyGetKey,
} from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { createSupabaseTokenVerifier } from "./supabase-token.js";

const SUPABASE_URL = "https://example.supabase.co";
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const USER_ID = "4f1c2b8e-1d2a-4b3c-9d8e-7f6a5b4c3d2e";

let privateKey: Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];
let keys: JWTVerifyGetKey;

beforeAll(async () => {
  const pair = await generateKeyPair("ES256");
  privateKey = pair.privateKey;
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "ES256" }],
  });
});

interface TokenOptions {
  claims?: Record<string, unknown>;
  issuer?: string;
  audience?: string;
  expiresIn?: string | number;
  subject?: string;
  kid?: string;
}

function token({
  claims = {},
  issuer = ISSUER,
  audience = "authenticated",
  expiresIn = "1h",
  subject = USER_ID,
  kid = "k1",
}: TokenOptions = {}): Promise<string> {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "ES256", kid })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(privateKey);
}

const verifier = () => createSupabaseTokenVerifier({ supabaseUrl: SUPABASE_URL, keys });

describe("Supabase token verifier", () => {
  it("accepts a signed-in person's token", async () => {
    await expect(verifier().verify(await token())).resolves.toEqual({
      userId: USER_ID,
      isAnonymous: false,
    });
  });

  it("marks anonymous sign-ins as anonymous (guests)", async () => {
    const t = await token({ claims: { is_anonymous: true } });
    await expect(verifier().verify(t)).resolves.toEqual({ userId: USER_ID, isAnonymous: true });
  });

  it("refuses an expired token", async () => {
    const t = await token({ expiresIn: Math.floor(Date.now() / 1000) - 60 });
    await expect(verifier().verify(t)).resolves.toBeNull();
  });

  it("refuses a token from another project or the wrong audience", async () => {
    const other = await token({ issuer: "https://other.supabase.co/auth/v1" });
    const anon = await token({ audience: "anon" });
    await expect(verifier().verify(other)).resolves.toBeNull();
    await expect(verifier().verify(anon)).resolves.toBeNull();
  });

  it("refuses a token whose subject isn't a user id", async () => {
    await expect(verifier().verify(await token({ subject: "service" }))).resolves.toBeNull();
  });

  it("refuses an old shared-secret (HS256) token, even with valid claims", async () => {
    const hs = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ISSUER)
      .setAudience("authenticated")
      .setSubject(USER_ID)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("a-shared-secret-that-is-long-enough!"));
    await expect(verifier().verify(hs)).resolves.toBeNull();
  });

  it("refuses a token signed by a key Supabase doesn't publish", async () => {
    await expect(verifier().verify(await token({ kid: "unknown" }))).resolves.toBeNull();
  });

  it("refuses garbage and tampered tokens", async () => {
    const t = await token();
    const tampered = `${t.slice(0, -4)}AAAA`;
    await expect(verifier().verify("not-a-token")).resolves.toBeNull();
    await expect(verifier().verify(tampered)).resolves.toBeNull();
  });

  it("rejects (cannot tell) when Supabase's keys can't be fetched", async () => {
    const down: JWTVerifyGetKey = () => Promise.reject(new TypeError("fetch failed"));
    const v = createSupabaseTokenVerifier({ supabaseUrl: SUPABASE_URL, keys: down });
    await expect(v.verify(await token())).rejects.toThrow("fetch failed");
  });

  it("rejects (cannot tell) when fetching the keys times out", async () => {
    const slow: JWTVerifyGetKey = () => Promise.reject(new errors.JWKSTimeout());
    const v = createSupabaseTokenVerifier({ supabaseUrl: SUPABASE_URL, keys: slow });
    await expect(v.verify(await token())).rejects.toBeInstanceOf(errors.JWKSTimeout);
  });
});
