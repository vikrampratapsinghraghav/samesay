import { AccessToken, TrackSource } from "livekit-server-sdk";

export interface CallTokens {
  /**
   * A token to join one call's room for 10 minutes (LiveKit renews it for people who stay
   * connected). Microphone and camera only, no data: captions and translations come from the
   * translator alone, so the other person can't fake them.
   */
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
      const at = new AccessToken(apiKey, apiSecret, { identity, ttl: "10m" });
      at.addGrant({
        room,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: false,
        canPublishSources: [TrackSource.MICROPHONE, TrackSource.CAMERA],
      });
      return { token: await at.toJwt(), url };
    },
  };
}
