import type { PushToken, PushTokens } from "@samesay/core";
import { AppState } from "react-native";

type Foreground = {
  addEventListener: (type: "change", handler: (state: string) => void) => { remove: () => void };
};

/**
 * Every push token this phone has (messages now, calls with CallKit), for the devices endpoint.
 * They may have changed whenever the app comes back to the front.
 */
export function pushTokensFrom(
  sources: (() => Promise<PushToken | null>)[],
  appState: Foreground = AppState,
): PushTokens {
  return {
    tokens: async () => {
      const found = await Promise.all(sources.map((source) => source()));
      return found.filter((token): token is PushToken => token !== null);
    },
    onChange: (listener) => {
      const subscription = appState.addEventListener("change", (state) => {
        if (state === "active") listener();
      });
      return () => {
        subscription.remove();
      };
    },
  };
}
