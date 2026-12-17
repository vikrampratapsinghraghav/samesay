import { voiceWords } from "./voice-words.ts";

describe("voiceWords", () => {
  it("names each voice state", () => {
    expect(voiceWords("ready")).toBe("Your voice");
    expect(voiceWords("processing")).toBe("Voice being made…");
    expect(voiceWords("failed")).toMatch(/record again/);
    expect(voiceWords(null)).toBe("Standard voice");
    expect(voiceWords(undefined)).toBe("Standard voice");
  });
});
