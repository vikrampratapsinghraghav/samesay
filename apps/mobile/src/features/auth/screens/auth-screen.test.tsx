import { screen } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { AuthScreen } from "./auth-screen.tsx";

describe("AuthScreen", () => {
  it("shows its title", async () => {
    await renderApp(<AuthScreen />);
    expect(screen.getByText("Auth")).toBeOnTheScreen();
  });
});
