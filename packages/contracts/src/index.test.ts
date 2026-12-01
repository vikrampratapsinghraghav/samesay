import { describe, expect, it } from "vitest";
import {
  TRANSLATOR_AGENT,
  callIdentity,
  captionSchema,
  translationTrackName,
  translatorDispatchSchema,
  userIdOf,
} from "./index.js";

describe("contracts", () => {
  it("names the translator agent", () => {
    expect(TRANSLATOR_AGENT).toBe("samesay-translator");
  });

  it("a dispatch carries two people and a budget", () => {
    const ok = {
      participants: [
        { userId: "a", lang: "en", voiceId: "v" },
        { userId: "b", lang: "uz", voiceId: null },
      ],
      limitSeconds: 600,
    };
    expect(translatorDispatchSchema.safeParse(ok).success).toBe(true);
    expect(translatorDispatchSchema.safeParse({ ...ok, limitSeconds: 10 }).success).toBe(false);
    expect(
      translatorDispatchSchema.safeParse({ ...ok, participants: ok.participants.slice(0, 1) })
        .success,
    ).toBe(false);
  });

  it("identities round-trip to the user id, including older user:device ones", () => {
    expect(userIdOf(callIdentity("u1"))).toBe("u1");
    expect(userIdOf("u1:iphone")).toBe("u1");
  });

  it("names each listener's translation track", () => {
    expect(translationTrackName("anna")).toBe("translation:anna");
  });

  it("captions may lack a translation", () => {
    expect(
      captionSchema.safeParse({ speaker: "a", original: "Hi", translated: null, lang: "en" })
        .success,
    ).toBe(true);
  });
});
