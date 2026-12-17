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
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Voice call" })).toBeNull();
  });

  it("offers More and calls when given", async () => {
    const onMore = jest.fn();
    const onCall = jest.fn();
    await renderApp(
      <ThreadHeader
        name="Dad"
        status="online"
        online
        translate={false}
        onBack={jest.fn()}
        onToggleTranslate={jest.fn()}
        onMore={onMore}
        onCall={onCall}
      />,
    );
    await userEvent.press(screen.getByRole("button", { name: "More" }));
    expect(onMore).toHaveBeenCalled();
    await userEvent.press(screen.getByRole("button", { name: "Voice call" }));
    await userEvent.press(screen.getByRole("button", { name: "Video call" }));
    expect(onCall.mock.calls).toEqual([["audio"], ["video"]]);
  });
});
