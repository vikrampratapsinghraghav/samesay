import { render, screen, userEvent } from "@testing-library/react-native";
import { Text } from "./text.tsx";
import { Sheet } from "./sheet.tsx";

describe("Sheet", () => {
  it("shows its title and closes from outside", async () => {
    const onClose = jest.fn();
    await render(
      <Sheet visible title="Report" onClose={onClose}>
        <Text>Why?</Text>
      </Sheet>,
    );
    expect(screen.getByText("Report")).toBeOnTheScreen();
    await userEvent.setup().press(
      screen.getByRole("button", {
        name: "Close",
        includeHiddenElements: true,
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });
});
