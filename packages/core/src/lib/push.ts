/** One push token this phone can receive on (docs/api/API.md "Devices (push)"). */
export type PushToken = {
  token: string;
  platform: "ios" | "android";
  environment: "sandbox" | "production";
  /** iPhone only: the PushKit VoIP token rings calls, the APNs token shows messages. */
  purpose?: "calls" | "messages";
};

/** Where push tokens come from: the native app (PushKit, APNs, FCM), or nowhere on the web. */
export type PushTokens = {
  tokens: () => Promise<PushToken[]>;
  /** Calls the listener when the tokens may have changed (the app came back to the front). */
  onChange?: (listener: () => void) => () => void;
};

/** The web and mock mode: no push. The native app replaces this (task 3 in the build plan). */
export const createNoPush = (): PushTokens => ({ tokens: () => Promise.resolve([]) });
