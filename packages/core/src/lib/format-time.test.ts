import { describe, expect, it } from "vitest";
import { dayLabel, duration, lastSeen, listTime } from "./format-time.ts";
import { languageName } from "./languages.ts";

const now = new Date(2026, 11, 2, 12, 0); // Wed 2 Dec 2026, 12:00 local

describe("time labels", () => {
  it("shows the clock today, then Yesterday, a weekday, then the date", () => {
    expect(listTime(new Date(2026, 11, 2, 9, 25).toISOString(), now)).toBe("09:25");
    expect(listTime(new Date(2026, 11, 1, 22, 0).toISOString(), now)).toBe("Yesterday");
    expect(listTime(new Date(2026, 10, 30, 8, 0).toISOString(), now)).toBe("Mon");
    expect(listTime(new Date(2026, 10, 12, 8, 0).toISOString(), now)).toBe("12 Nov");
  });

  it("labels days for the chat", () => {
    expect(dayLabel(new Date(2026, 11, 2, 1).toISOString(), now)).toBe("Today");
    expect(dayLabel(new Date(2026, 11, 1, 1).toISOString(), now)).toBe("Yesterday");
  });

  it("formats call durations", () => {
    expect(duration(75)).toBe("1:15");
    expect(duration(0)).toBe("0:00");
  });
});

describe("languageName", () => {
  it("writes languages in their own language", () => {
    expect(languageName("uz")).toBe("Oʻzbekcha");
    expect(languageName("ru")).toBe("Русский");
    expect(languageName("de")).toBe("de");
  });

  it("says when someone was last seen", () => {
    expect(lastSeen(new Date(2026, 11, 2, 11, 59, 30).toISOString(), now)).toBe(
      "last seen just now",
    );
    expect(lastSeen(new Date(2026, 11, 2, 9, 12).toISOString(), now)).toBe("last seen 09:12");
    expect(lastSeen(new Date(2026, 11, 1, 22, 0).toISOString(), now)).toBe("last seen yesterday");
    expect(lastSeen(new Date(2026, 10, 12, 8, 0).toISOString(), now)).toBe("last seen 12 Nov");
  });
});
