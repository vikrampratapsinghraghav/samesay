import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { ThreadHeader } from "./thread-header.tsx";

describe("ThreadHeader", () => {
  it("shows who and how, goes back and switches translation", async () => {
    const onBack = jest.fn();
    const onToggleTranslate = jest.fn();
    await renderApp(
      <ThreadHeader
        name="Dad"
        status="typing…"
        online
        translate
        onBack={onBack}
        onToggleTranslate={onToggleTranslate}
      />,
    );
    expect(screen.getByText("typing…")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Back" }));
    await userEvent.press(screen.getByRole("button", { name: "Translate messages" }));
    expect(onBack).toHaveBeenCalled();
    expect(onToggleTranslate).toHaveBeenCalled();
  });
});
