import { audioToHear } from "./audio-plan.ts";

const tracks = [{ name: "microphone" }, { name: "translation:me" }, { name: "translation:them" }];

describe("audioToHear", () => {
  it("hears your translation, not their own voice, when translating", () => {
    expect([...audioToHear(tracks, "me", true)]).toEqual(["translation:me"]);
  });

  it("hears their voice when translation is off", () => {
    expect([...audioToHear(tracks, "me", false)]).toEqual(["microphone"]);
  });

  it("hears their voice while the translator isn't in the call", () => {
    expect([...audioToHear([{ name: "microphone" }], "me", true)]).toEqual(["microphone"]);
  });

  it("never hears someone else's translation", () => {
    expect(audioToHear([{ name: "translation:them" }], "me", false).size).toBe(0);
  });
});
