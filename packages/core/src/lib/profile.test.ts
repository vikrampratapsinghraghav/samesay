import { describe, expect, it } from "vitest";
import {
  isPlaceholderUsername,
  needsProfile,
  startingName,
  startingUsername,
  USERNAME_PATTERN,
} from "./profile.ts";

describe("profile", () => {
  it("spots the placeholder account", () => {
    expect(isPlaceholderUsername("u0123456789abcdef")).toBe(true);
    expect(isPlaceholderUsername("aziz")).toBe(false);
    expect(needsProfile({ name: "Guest", username: "u0123456789abcdef" })).toBe(true);
    expect(needsProfile({ name: "Aziz", username: "u0123456789abcdef" })).toBe(true);
    expect(needsProfile({ name: " ", username: "aziz" })).toBe(true);
    expect(needsProfile({ name: "Aziz", username: "aziz" })).toBe(false);
  });

  it("prefills only real values", () => {
    expect(startingName({ name: "Guest" })).toBe("");
    expect(startingName({ name: "Aziz" })).toBe("Aziz");
    expect(startingName(undefined)).toBe("");
    expect(startingUsername({ username: "u0123456789abcdef" })).toBe("");
    expect(startingUsername({ username: "aziz" })).toBe("aziz");
  });

  it("accepts usernames the backend accepts", () => {
    expect(USERNAME_PATTERN.test("aziz_99")).toBe(true);
    expect(USERNAME_PATTERN.test("Az")).toBe(false);
  });
});
