import { inviteMessage, searchMode } from "./search-mode.ts";

describe("searchMode", () => {
  it("tells a phone number from a name and from too little", () => {
    expect(searchMode("+998 90 111 22 33", null)).toEqual({ kind: "phone", e164: "+998901112233" });
    expect(searchMode(" zar ", null)).toEqual({ kind: "name", query: "zar" });
    expect(searchMode("za", null)).toEqual({ kind: "hint" });
    expect(searchMode("12", null)).toEqual({ kind: "hint" });
  });
});

describe("inviteMessage", () => {
  it("says how to find you when you have a username", () => {
    expect(inviteMessage("vikram")).toContain("@vikram");
    expect(inviteMessage(undefined)).not.toContain("@");
  });
});
