import { render, screen } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { Badge } from "./badge.tsx";

describe("Badge", () => {
  it("shows the count and caps it at 99+", async () => {
    await render(
      <ThemeProvider scheme="light">
        <Badge count={3} />
        <Badge count={120} />
      </ThemeProvider>,
    );
    expect(screen.getByText("3")).toBeOnTheScreen();
    expect(screen.getByText("99+")).toBeOnTheScreen();
    expect(screen.getByLabelText("120 unread")).toBeOnTheScreen();
  });
});
