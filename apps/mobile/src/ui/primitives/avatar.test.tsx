import { render, screen } from "@testing-library/react-native";
import { Avatar, initials } from "./avatar.tsx";

describe("initials", () => {
  it.each([
    ["Aziz Karimov", "AK"],
    ["dilnoza", "D"],
    ["Ali Vali Soli", "AS"],
    ["  ", "?"],
  ])("%s → %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});

describe("Avatar", () => {
  it("shows a dot only when online", async () => {
    await render(<Avatar name="Aziz" online />);
    expect(screen.getByTestId("online-dot", { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it("has no dot when away", async () => {
    await render(<Avatar name="Aziz" size={36} />);
    expect(
      screen.queryByTestId("online-dot", { includeHiddenElements: true }),
    ).not.toBeOnTheScreen();
  });
});
