import { fireEvent, render, screen } from "@testing-library/react-native";
import { ThemeProvider } from "../theme/theme.tsx";
import { Composer } from "./composer.tsx";

describe("Composer", () => {
  it("sends trimmed text, clears itself and reports typing", async () => {
    const onSend = jest.fn();
    const onTyping = jest.fn();
    await render(
      <ThemeProvider scheme="light">
        <Composer placeholder="Write in English" onSend={onSend} onTyping={onTyping} />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(onSend).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Message"), "  Hello  ");
    expect(onTyping).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(onSend).toHaveBeenCalledWith("Hello");
    expect(screen.getByLabelText("Message").props.value).toBe("");
  });
});
