import { render, screen, userEvent } from "@testing-library/react-native";
import { Banner } from "./banner.tsx";

describe("Banner", () => {
  it("alerts and offers its fix", async () => {
    const onPress = jest.fn();
    await render(
      <Banner kind="error" message="Couldn't send." action={{ label: "Try again", onPress }} />,
    );
    expect(screen.getByText("Couldn't send.")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("button", { name: "Try again" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("warns without an action", async () => {
    await render(<Banner message="You're offline." />);
    expect(screen.getByText("You're offline.")).toBeOnTheScreen();
  });
});
