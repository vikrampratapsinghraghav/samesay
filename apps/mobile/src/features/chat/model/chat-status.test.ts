import { chatStatus } from "./chat-status.ts";

const base = { typing: false, online: false, lastSeenAt: null, theirLanguage: "Oʻzbekcha" };

describe("chatStatus", () => {
  it("prefers typing, then online, then last seen, then their language", () => {
    expect(chatStatus({ ...base, typing: true, online: true })).toBe("typing…");
    expect(chatStatus({ ...base, online: true })).toBe("online");
    const now = new Date("2026-12-10T12:00:00Z");
    expect(chatStatus({ ...base, lastSeenAt: "2026-12-10T11:59:30Z", now })).toBe(
      "last seen just now",
    );
    expect(chatStatus(base)).toBe("Reads Oʻzbekcha");
  });
});
