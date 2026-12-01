import { describe, expect, it } from "vitest";
import { STANDARD_VOICE, languageName, parseCallPlan, userIdOf } from "./call-plan.js";

const META = JSON.stringify({
  participants: [
    { userId: "vikram", lang: "en", voiceId: "voice-v" },
    { userId: "anna", lang: "uz", voiceId: null },
  ],
  limitSeconds: 1200,
});

describe("call plan", () => {
  it("reads who is in the call, their language and voice from the dispatch", () => {
    const plan = parseCallPlan(META);
    if (typeof plan === "string") throw new Error(plan);
    expect(plan.people.get("vikram")).toEqual({ userId: "vikram", lang: "en", voice: "voice-v" });
    expect(plan.people.get("anna")).toEqual({ userId: "anna", lang: "uz", voice: STANDARD_VOICE });
    expect(plan.limitSeconds).toBe(1200);
  });

  it("each person's listener is the other one", () => {
    const plan = parseCallPlan(META);
    if (typeof plan === "string") throw new Error(plan);
    expect(plan.listenerOf("vikram")?.userId).toBe("anna");
    expect(plan.listenerOf("anna")?.userId).toBe("vikram");
    expect(plan.listenerOf("stranger")).toBeUndefined();
  });

  it("nothing to do when both speak the same language", () => {
    const same = JSON.stringify({
      participants: [
        { userId: "a", lang: "en", voiceId: null },
        { userId: "b", lang: "en", voiceId: null },
      ],
      limitSeconds: 1200,
    });
    expect(parseCallPlan(same)).toBe("same-language");
  });

  it("refuses broken metadata instead of guessing", () => {
    expect(parseCallPlan("")).toBe("invalid");
    expect(parseCallPlan("{oops")).toBe("invalid");
    expect(parseCallPlan(JSON.stringify({ participants: [{ userId: "a", lang: "en" }] }))).toBe(
      "invalid",
    );
  });

  it("refuses a dispatch without a translation budget", () => {
    const noLimit = JSON.parse(META) as Record<string, unknown>;
    delete noLimit["limitSeconds"];
    expect(parseCallPlan(JSON.stringify(noLimit))).toBe("invalid");
  });

  it("finds the user behind a LiveKit identity (user:device)", () => {
    expect(userIdOf("vikram:iphone-15")).toBe("vikram");
    expect(userIdOf("agent-xyz")).toBe("agent-xyz");
  });

  it("names languages in English for the translation prompt", () => {
    expect(languageName("uz")).toBe("Uzbek");
    expect(languageName("en")).toBe("English");
  });
});
