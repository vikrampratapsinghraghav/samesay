import { AccessToken } from "livekit-server-sdk";

export interface CallTokens {
  /** A token to join one call's room: publish and subscribe there only, for 2 hours. */
  forCall(input: { room: string; identity: string }): Promise<{ token: string; url: string }>;
}

export function createLiveKitTokens({
  url,
  apiKey,
  apiSecret,
}: {
  url: string;
  apiKey: string;
  apiSecret: string;
}): CallTokens {
  return {
    async forCall({ room, identity }) {
      const at = new AccessToken(apiKey, apiSecret, { identity, ttl: "2h" });
      at.addGrant({
        room,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      });
      return { token: await at.toJwt(), url };
    },
  };
}
