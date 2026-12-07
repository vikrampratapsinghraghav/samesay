import { describe, expect, it } from "vitest";
import { COUNTRIES, countryByCode, parsePhone } from "./phone.ts";

const UZ = countryByCode("UZ");
const AE = countryByCode("AE");

describe("COUNTRIES", () => {
  it("starts with Uzbekistan and has a unique code and example for each", () => {
    expect(COUNTRIES[0]?.code).toBe("UZ");
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    for (const c of COUNTRIES) expect(c.example).toMatch(/^[\d ]+$/);
  });
});

describe("parsePhone", () => {
  it("puts the chosen country's code in front of a national number", () => {
    expect(parsePhone("90 123 45 67", UZ)).toEqual({ ok: true, e164: "+998901234567" });
    expect(parsePhone("50 123 4567", AE)).toEqual({ ok: true, e164: "+971501234567" });
  });

  it("drops the leading 0 people type out of habit", () => {
    expect(parsePhone("050 123 4567", AE)).toEqual({ ok: true, e164: "+971501234567" });
  });

  it("keeps a number typed with its own + code, whatever country is chosen", () => {
    expect(parsePhone("+1 (201) 555-0123", AE)).toEqual({ ok: true, e164: "+12015550123" });
  });

  it("refuses letters", () => {
    expect(parsePhone("50 12a 4567", AE)).toEqual({ ok: false, reason: "letters" });
  });

  it("refuses an empty, too short or too long number", () => {
    expect(parsePhone("", AE)).toEqual({ ok: false, reason: "empty" });
    expect(parsePhone("50 12", AE)).toEqual({ ok: false, reason: "short" });
    expect(parsePhone("+1 201", AE)).toEqual({ ok: false, reason: "short" });
    expect(parsePhone("5012345678901234", AE)).toEqual({ ok: false, reason: "long" });
  });
});
