import type { PushToken } from "@samesay/core";
import { pushTokensFrom } from "./push-tokens.ts";

const MESSAGES: PushToken = {
  token: "a1",
  platform: "ios",
  environment: "sandbox",
  purpose: "messages",
};

describe("pushTokensFrom", () => {
  it("collects the tokens this phone has and skips the missing ones", async () => {
    const tokens = pushTokensFrom([() => Promise.resolve(MESSAGES), () => Promise.resolve(null)]);
    await expect(tokens.tokens()).resolves.toEqual([MESSAGES]);
  });
});

describe("pushTokensFrom changes", () => {
  it("reports a change each time the app comes back to the front", () => {
    let onState: ((state: string) => void) | undefined;
    const remove = jest.fn();
    const appState = {
      addEventListener: (_: "change", handler: (state: string) => void) => {
        onState = handler;
        return { remove };
      },
    };
    const tokens = pushTokensFrom([], appState);
    const listener = jest.fn();
    const stop = tokens.onChange?.(listener);
    onState?.("background");
    onState?.("active");
    expect(listener).toHaveBeenCalledTimes(1);
    stop?.();
    expect(remove).toHaveBeenCalled();
  });
});
