import { render, screen } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { DateChip } from "./date-chip.tsx";

describe("DateChip", () => {
  it("shows its label", async () => {
    await render(
      <ThemeProvider scheme="light">
        <DateChip label="Today" />
      </ThemeProvider>,
    );
    expect(screen.getByText("Today")).toBeOnTheScreen();
  });
});
