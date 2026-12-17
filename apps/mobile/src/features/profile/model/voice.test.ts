import { cleanUsername, clock, scriptFor } from "./voice.ts";

describe("voice model", () => {
  it("gives a script in the language you speak, English otherwise", () => {
    expect(scriptFor("uz")).toMatch(/Xayrli tong/);
    expect(scriptFor("xx")).toMatch(/Good morning/);
  });

  it("shows seconds as a clock", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(75)).toBe("1:15");
  });

  it("keeps a username to what's allowed", () => {
    expect(cleanUsername("Vik ram_1!")).toBe("vikram_1");
  });
});
