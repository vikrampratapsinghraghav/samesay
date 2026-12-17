import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { PrivacyScreen } from "./privacy-screen.tsx";

const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack }) }));

describe("PrivacyScreen", () => {
  it("explains what is kept, and goes back", async () => {
    await renderApp(<PrivacyScreen />);
    expect(screen.getByText("Calls")).toBeOnTheScreen();
    expect(screen.getByText(/Your number isn't shown to anyone/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockBack).toHaveBeenCalled();
  });
});
