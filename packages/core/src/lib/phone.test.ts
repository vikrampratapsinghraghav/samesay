import { describe, expect, it } from "vitest";
import { COUNTRIES, countryByCode, parsePhone, phoneSearch } from "./phone.ts";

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

describe("phoneSearch", () => {
  it("reads a full international number", () => {
    expect(phoneSearch("+998 90 111 22 33", null)).toBe("+998901112233");
    expect(phoneSearch("00998901112233", null)).toBe("+998901112233");
  });

  it("adds your own country code to a local number", () => {
    expect(phoneSearch("050 000 0002", "+971504191866")).toBe("+971500000002");
    expect(phoneSearch("90 111 22 33", "+998905556677")).toBe("+998901112233");
  });

  it("is null for names, usernames and too-short numbers", () => {
    expect(phoneSearch("zarina", "+998905556677")).toBeNull();
    expect(phoneSearch("uz_test", null)).toBeNull();
    expect(phoneSearch("1234", "+998905556677")).toBeNull();
  });

  it("can't guess the country of a local number without your own number", () => {
    expect(phoneSearch("901112233", null)).toBeNull();
  });
});
