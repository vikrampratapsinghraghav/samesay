import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { LanguageSheet } from "./language-sheet.tsx";

describe("LanguageSheet", () => {
  it("picks a language and closes", async () => {
    const onPick = jest.fn();
    const onClose = jest.fn();
    await renderApp(<LanguageSheet visible value="en" onPick={onPick} onClose={onClose} />);
    await userEvent.press(screen.getByRole("radio", { name: "Русский" }));
    expect(onPick).toHaveBeenCalledWith("ru");
    expect(onClose).toHaveBeenCalled();
  });
});
