import { fireEvent, render, screen } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { Bubble, bubbleLabel, type BubbleProps } from "./bubble.tsx";

const show = (props: BubbleProps) =>
  render(
    <ThemeProvider scheme="light">
      <Bubble {...props} />
    </ThemeProvider>,
  );

describe("Bubble", () => {
  it("shows the translation on top and the original underneath", async () => {
    await show({
      side: "theirs",
      text: "Hello",
      original: "Salom",
      originalLanguage: "Oʻzbekcha",
      time: "09:30",
    });
    expect(screen.getByText("Hello")).toBeOnTheScreen();
    expect(screen.getByText("Salom")).toBeOnTheScreen();
    expect(screen.getByLabelText("They: Hello. Oʻzbekcha: Salom. 09:30")).toBeOnTheScreen();
  });

  it("says when a message is being translated", async () => {
    await show({ side: "theirs", original: "Salom", translating: true, time: "09:30" });
    expect(screen.getByText("Translating…")).toBeOnTheScreen();
  });

  it("offers Try again on a failed message of mine", async () => {
    const onRetry = jest.fn();
    await show({ side: "mine", text: "Hi", status: "failed", time: "09:30", onRetry });
    await fireEvent.press(screen.getByRole("button", { name: "Not sent. Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("reads out how far my message got", () => {
    expect(bubbleLabel({ side: "mine", text: "Hi", status: "read", time: "09:30" })).toBe(
      "You: Hi. 09:30. Read",
    );
    expect(
      bubbleLabel({
        side: "mine",
        text: "Hi",
        status: "failed",
        failedLabel: "Not translated",
        time: "1",
      }),
    ).toBe("You: Hi. 1. Not translated");
    expect(bubbleLabel({ side: "theirs", time: "1" })).toBe("They: . 1");
  });

  it("shows ticks for sent and pending messages", async () => {
    await show({ side: "mine", text: "Hi", status: "pending", time: "09:30" });
    expect(screen.getByLabelText("You: Hi. 09:30. Sending")).toBeOnTheScreen();
  });
});
