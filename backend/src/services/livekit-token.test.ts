import { decodeJwt, jwtVerify } from "jose";
import { describe, expect, it } from "vitest";
import { createLiveKitTokens } from "./livekit-token.js";

const SECRET = "test-livekit-secret-that-is-long-enough";
const tokens = createLiveKitTokens({
  url: "wss://samesay.livekit.cloud",
  apiKey: "APItest",
  apiSecret: SECRET,
});

describe("LiveKit tokens", () => {
  it("lets one person join one call room, and nothing else", async () => {
    const { token, url } = await tokens.forCall({ room: "c-abcdefghjkmn", identity: "u1:iphone" });
    expect(url).toBe("wss://samesay.livekit.cloud");
    const claims = decodeJwt(token);
    expect(claims.sub).toBe("u1:iphone");
    expect(claims.iss).toBe("APItest");
    expect(claims["video"]).toEqual({
      room: "c-abcdefghjkmn",
      roomJoin: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: false,
      canPublishSources: ["microphone", "camera"],
    });
  });

  it("is signed with the LiveKit secret and lasts 10 minutes", async () => {
    const { token } = await tokens.forCall({ room: "c-abcdefghjkmn", identity: "u1:iphone" });
    const { payload } = await jwtVerify(token, new TextEncoder().encode(SECRET));
    expect((payload.exp ?? 0) - (payload.nbf ?? payload.iat ?? 0)).toBeCloseTo(600, -1);
  });
});
