import { render, screen, userEvent } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { TopBar } from "./top-bar.tsx";

describe("TopBar", () => {
  it("goes back and names the screen", async () => {
    const onBack = jest.fn();
    await render(
      <ThemeProvider scheme="light">
        <TopBar title="Blocked people" onBack={onBack} />
      </ThemeProvider>,
    );
    expect(screen.getByRole("header")).toHaveTextContent("Blocked people");
    await userEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });

  it("can close instead", async () => {
    await render(
      <ThemeProvider scheme="light">
        <TopBar title="Edit" onBack={jest.fn()} close />
      </ThemeProvider>,
    );
    expect(screen.getByRole("button", { name: "Close" })).toBeOnTheScreen();
  });
});
