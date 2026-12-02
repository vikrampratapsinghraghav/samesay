import { z } from "zod";
import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { check, dbDate, parseRows, parseValue } from "./postgrest.js";

describe("Postgrest helpers", () => {
  it("checks rows and values against a schema", () => {
    expect(parseRows(z.object({ n: z.number() }), { data: [{ n: 1 }], error: null })).toEqual([
      { n: 1 },
    ]);
    expect(
      parseValue(z.uuid(), { data: "9b2c1f4e-0000-4000-8000-000000000001", error: null }),
    ).toBe("9b2c1f4e-0000-4000-8000-000000000001");
  });

  it("errors and odd data are outages (503)", () => {
    expect(() => {
      check({ message: "boom" });
    }).toThrow(ServiceUnavailableError);
    expect(() =>
      parseRows(z.object({ n: z.number() }), { data: [{ n: "x" }], error: null }),
    ).toThrow(ServiceUnavailableError);
    expect(() => parseValue(z.number(), { data: null, error: { message: "down" } })).toThrow(
      ServiceUnavailableError,
    );
  });

  it("reads database timestamps as dates", () => {
    expect(dbDate.parse("2026-12-01T12:00:00+00:00")).toEqual(new Date("2026-12-01T12:00:00Z"));
  });
});
