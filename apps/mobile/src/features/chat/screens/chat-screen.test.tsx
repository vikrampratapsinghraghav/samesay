import { screen } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { ChatScreen } from "./chat-screen.tsx";

describe("ChatScreen", () => {
  it("shows its title", async () => {
    await renderApp(<ChatScreen />);
    expect(screen.getByText("Chat")).toBeOnTheScreen();
  });
});
