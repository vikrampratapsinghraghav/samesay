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
