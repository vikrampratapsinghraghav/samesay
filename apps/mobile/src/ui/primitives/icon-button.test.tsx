import { render, screen, userEvent } from "@testing-library/react-native";
import { IconButton } from "./icon-button.tsx";

describe("IconButton", () => {
  it("is read by its label and reports toggles", async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="mic-off" label="Mute" onPress={onPress} selected />);
    const button = screen.getByRole("button", { name: "Mute" });
    expect(button).toBeSelected();
    await userEvent.setup().press(button);
    expect(onPress).toHaveBeenCalled();
  });

  it("can be disabled and unfilled", async () => {
    await render(
      <IconButton icon="close" label="Close" onPress={jest.fn()} disabled fill="none" />,
    );
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
  });
});
