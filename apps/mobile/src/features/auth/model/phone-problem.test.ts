import { cleanCode, numberProblem, spacedPhone } from "./phone-problem.ts";

describe("numberProblem", () => {
  it("says what is wrong in plain words", () => {
    expect(numberProblem("empty")).toBe("Enter your phone number.");
    expect(numberProblem("short")).toMatch(/too short/);
    expect(numberProblem("long")).toMatch(/too long/);
    expect(numberProblem("letters")).toMatch(/numbers only/);
  });
});

describe("spacedPhone", () => {
  it("spaces a number for reading", () => {
    expect(spacedPhone("+971501234567")).toBe("+971 50 123 4567");
    expect(spacedPhone("+998901234567")).toBe("+998 90 123 4567");
  });

  it("leaves other shapes alone", () => {
    expect(spacedPhone("+44123")).toBe("+44123");
  });
});

describe("cleanCode", () => {
  it("keeps up to six digits", () => {
    expect(cleanCode("12 34-56 78")).toBe("123456");
    expect(cleanCode("abc")).toBe("");
  });
});
