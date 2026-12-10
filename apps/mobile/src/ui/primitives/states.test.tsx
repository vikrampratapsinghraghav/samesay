import { render, screen, userEvent } from "@testing-library/react-native";
import { EmptyState, Loading, ScreenError } from "./states.tsx";

describe("states", () => {
  it("loading has words for VoiceOver", async () => {
    await render(<Loading label="Loading chats" />);
    expect(screen.getByLabelText("Loading chats")).toBeOnTheScreen();
  });

  it("empty offers its action", async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        icon="chatbubbles-outline"
        title="No chats yet"
        body="Start one."
        action={{ label: "New chat", onPress }}
      />,
    );
    await userEvent.setup().press(screen.getByRole("button", { name: "New chat" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("error offers Try again", async () => {
    const onRetry = jest.fn();
    await render(<ScreenError message="Can't reach Samesay." onRetry={onRetry} />);
    await userEvent.setup().press(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("error without retry", async () => {
    await render(<ScreenError message="Gone." />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });
});
