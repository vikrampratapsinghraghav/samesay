import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { SettingsScreen } from "./settings-screen.tsx";

describe("SettingsScreen", () => {
  it("shows who you are and signs out", async () => {
    const { services } = await renderApp(<SettingsScreen />);
    expect(await screen.findByText("Vikram")).toBeOnTheScreen();
    expect(screen.getByText("@vikram · English")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Sign out" }));
    expect(services.auth.userId()).toBeNull();
  });
});
