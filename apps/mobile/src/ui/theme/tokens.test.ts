import { avatarTint, AVATAR_TINTS, DARK, LIGHT, SPACE } from "./tokens.ts";

describe("tokens", () => {
  it("keeps every space on the 4-pt grid", () => {
    for (const value of Object.values(SPACE)) expect(value % 4).toBe(0);
  });

  it("gives dark mode its own surfaces and the same keys", () => {
    expect(Object.keys(DARK).sort()).toEqual(Object.keys(LIGHT).sort());
    expect(DARK.page).not.toBe(LIGHT.page);
  });

  it("gives a name the same avatar tint every time", () => {
    expect(avatarTint("Aziz")).toBe(avatarTint("Aziz"));
    expect(AVATAR_TINTS).toContain(avatarTint("Dilnoza"));
  });
});
