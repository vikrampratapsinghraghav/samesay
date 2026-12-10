import type { PushToken, PushTokens } from "@samesay/core";

/** Every push token this phone has (messages now, calls with CallKit), for the devices endpoint. */
export function pushTokensFrom(sources: (() => Promise<PushToken | null>)[]): PushTokens {
  return {
    tokens: async () => {
      const found = await Promise.all(sources.map((source) => source()));
      return found.filter((token): token is PushToken => token !== null);
    },
  };
}
