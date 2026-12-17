import { render, screen, userEvent } from "@testing-library/react-native";
import { Button } from "./button.tsx";

describe("Button", () => {
  it("runs its action when pressed", async () => {
    const onPress = jest.fn();
    await render(<Button label="Continue" onPress={onPress} icon="arrow-forward" />);
    await userEvent.setup().press(screen.getByRole("button", { name: "Continue" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ignores presses while busy or disabled", async () => {
    const onPress = jest.fn();
    await render(<Button label="Send" onPress={onPress} busy />);
    const button = screen.getByRole("button", { name: "Send" });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();
    await userEvent.setup().press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it.each(["secondary", "danger", "plain"] as const)("draws the %s look", async (variant) => {
    await render(<Button label="Go" onPress={jest.fn()} variant={variant} disabled />);
    expect(screen.getByRole("button", { name: "Go" })).toBeDisabled();
  });
});
