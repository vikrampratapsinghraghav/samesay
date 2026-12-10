import { render, screen, userEvent } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { CallButton, CallControls } from "./call-button.tsx";

describe("CallButton", () => {
  it("is a named toggle that reads its state", async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider scheme="dark">
        <CallControls>
          <CallButton icon="mic-off" label="Mute" on onPress={onPress} />
          <CallButton icon="call" label="End" end onPress={jest.fn()} />
        </CallControls>
      </ThemeProvider>,
    );
    const mute = screen.getByRole("button", { name: "Mute" });
    expect(mute).toBeSelected();
    await userEvent.press(mute);
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "End" })).not.toBeSelected();
    expect(screen.getByText("End")).toBeOnTheScreen();
  });
});
