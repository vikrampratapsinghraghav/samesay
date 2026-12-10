import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { WelcomeScreen } from "./welcome-screen.tsx";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("WelcomeScreen", () => {
  it("says what Samesay does and leads to the phone step", async () => {
    await renderApp(<WelcomeScreen />);
    expect(screen.getByRole("header", { name: /They hear theirs/ })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Get started" }));
    expect(mockPush).toHaveBeenCalledWith("/phone");
  });

  it("has no guest sign-in", async () => {
    await renderApp(<WelcomeScreen />);
    expect(screen.queryByText(/guest/i)).toBeNull();
  });
});
